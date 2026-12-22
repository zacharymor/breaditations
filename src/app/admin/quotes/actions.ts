"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAuthorClient } from "@/lib/auth";
import { breadifyQuotes, extractQuotes } from "@/lib/breadify";
import { X_POSTS_TAG } from "@/lib/x";
import { findTrendingPosts, publishPost } from "@/lib/x-api";
import { authorTokens } from "@/lib/x-oauth";
import { QUEUE_INTERVALS } from "@/lib/queue";
import { parsePostId, X_MAX_LENGTH, xLength } from "@/lib/x-text";

export type ActionResult = { error?: string; message?: string };
type Db = NonNullable<Awaited<ReturnType<typeof getAuthorClient>>>;

/** Every action here can be called directly over HTTP, so each one checks access. */
async function asAuthor(
  run: (db: Db) => Promise<ActionResult>
): Promise<ActionResult> {
  const db = await getAuthorClient();
  if (!db) return { error: "Please sign in as an author." };
  try {
    return await run(db);
  } catch (error) {
    console.error("Quote admin action failed:", error);
    return {
      error: error instanceof Error ? error.message : "Something went wrong.",
    };
  } finally {
    revalidatePath("/admin/quotes");
  }
}

const normalize = (text: string) =>
  text.replace(/[^a-zA-Z0-9]+/g, "").toLowerCase();

async function addDrafts(
  db: Db,
  quotes: { id: string; text: string; earlier: string[] }[]
): Promise<number> {
  const drafts = await breadifyQuotes(quotes);
  if (drafts.length === 0) throw new Error("Claude returned no drafts.");
  const { error } = await db
    .from("quote_drafts")
    .insert(drafts.map(({ quote_id, text }) => ({ quote_id, text: text.trim() })));
  if (error) throw new Error(error.message);
  return drafts.length;
}

export async function findTrending(): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const posts = await findTrendingPosts();
    if (posts.length === 0) return { message: "No popular posts found right now." };

    const likes = new Map(posts.map((post) => [post.id, post.likes]));
    const now = new Date().toISOString();
    const rows = new Map<string, Record<string, unknown>>();
    for (const quote of await extractQuotes(posts)) {
      const key = normalize(quote.text);
      if (!key || rows.has(key)) continue;
      rows.set(key, {
        text: quote.text.trim(),
        source: quote.source,
        attribution: quote.attribution,
        trending_post_id: quote.post_id,
        trending_likes: likes.get(quote.post_id) ?? 0,
        last_trending_at: now,
      });
    }
    if (rows.size === 0) return { message: "Popular posts found, but no quotes in them." };

    const { data: saved, error } = await db
      .from("quotes")
      .upsert([...rows.values()], { onConflict: "normalized" })
      .select("id, text, quote_drafts(id)");
    if (error) throw new Error(error.message);

    const fresh = saved.filter((quote) => quote.quote_drafts.length === 0);
    if (fresh.length === 0) {
      return { message: `Found ${saved.length} quotes, all already in the library.` };
    }
    const count = await addDrafts(
      db,
      fresh.map(({ id, text }) => ({ id, text, earlier: [] }))
    );
    return { message: `Found ${saved.length} quotes and breadified ${count}.` };
  });
}

export async function addQuote(text: string, source: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    if (!normalize(text)) return { error: "Enter a quote." };
    const { data, error } = await db
      .from("quotes")
      .insert({ text: text.trim(), source: source.trim() || null })
      .select("id, text")
      .single();
    if (error?.code === "23505") return { error: "That quote is already in the library." };
    if (error) throw new Error(error.message);
    await addDrafts(db, [{ ...data, earlier: [] }]);
    return { message: "Quote added and breadified." };
  });
}

export async function breadifyAgain(quoteId: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const { data, error } = await db
      .from("quotes")
      .select("id, text, quote_drafts(text)")
      .eq("id", quoteId)
      .single();
    if (error) throw new Error(error.message);
    await addDrafts(db, [
      { id: data.id, text: data.text, earlier: data.quote_drafts.map((d) => d.text) },
    ]);
    return { message: "New version added." };
  });
}

function checkText(text: string): string | null {
  if (!text.trim()) return "The post is empty.";
  const length = xLength(text.trim());
  return length > X_MAX_LENGTH ? `Too long for X: ${length} of ${X_MAX_LENGTH}.` : null;
}

export async function saveDraft(id: string, text: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    if (!text.trim()) return { error: "The post is empty." };
    const { data, error } = await db
      .from("quote_drafts")
      .update({ text: text.trim() })
      .eq("id", id)
      .eq("status", "draft")
      .select("id");
    if (error) throw new Error(error.message);
    return data.length ? { message: "Saved." } : { error: "This draft has changed. Reload." };
  });
}

export async function discardDraft(id: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const { error } = await db
      .from("quote_drafts")
      .update({ status: "discarded" })
      .eq("id", id)
      .eq("status", "draft");
    if (error) throw new Error(error.message);
    return {};
  });
}

/** Moves draft to "posting" in one step, so a double click can't post twice. */
async function claim(db: Db, id: string, values: Record<string, unknown>) {
  const { data, error } = await db
    .from("quote_drafts")
    .update({ ...values, status: "posting" })
    .eq("id", id)
    .eq("status", "draft")
    .select("id");
  if (error) throw new Error(error.message);
  return data.length === 1;
}

export async function approveAndPost(id: string, text: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const problem = checkText(text);
    if (problem) return { error: problem };
    const claimed = await claim(db, id, {
      text: text.trim(),
      kind: "post",
      target_post_id: null,
    });
    if (!claimed) return { error: "This draft was already posted or changed. Reload." };

    const result = await publishPost(authorTokens(db), text.trim());
    if (result.status === "unknown") {
      return { error: `${result.error} Check your X profile, then confirm below.` };
    }
    const { error } = await db
      .from("quote_drafts")
      .update(
        result.status === "posted"
          ? { status: "posted", x_post_id: result.id, posted_at: new Date().toISOString() }
          : { status: "draft" }
      )
      .eq("id", id);
    if (result.status === "rejected") return { error: result.error };
    updateTag(X_POSTS_TAG);
    if (error) return { error: "Posted to X, but saving that failed. Confirm it below." };
    return { message: "Posted to X." };
  });
}

/** Approves a post but leaves sending it to the queue timer. */
export async function approveAndQueue(id: string, text: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const problem = checkText(text);
    if (problem) return { error: problem };
    const { data, error } = await db
      .from("quote_drafts")
      .update({
        text: text.trim(),
        kind: "post",
        target_post_id: null,
        status: "queued",
        queued_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", "draft")
      .select("id");
    if (error) throw new Error(error.message);
    return data.length ? {} : { error: "This draft was already posted or changed. Reload." };
  });
}

export async function removeFromQueue(id: string): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const { data, error } = await db
      .from("quote_drafts")
      .update({ status: "draft", queued_at: null })
      .eq("id", id)
      .eq("status", "queued")
      .select("id");
    if (error) throw new Error(error.message);
    return data.length ? {} : { error: "Too late: this post is no longer in the queue." };
  });
}

export async function setQueueInterval(minutes: number): Promise<ActionResult> {
  return asAuthor(async (db) => {
    if (!QUEUE_INTERVALS.some(([value]) => value === minutes)) {
      return { error: "Unknown interval." };
    }
    const { error } = await db
      .from("post_queue")
      .update({ interval_minutes: minutes })
      .eq("id", true);
    if (error) throw new Error(error.message);
    return {};
  });
}

export async function setQueuePaused(paused: boolean): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const { error } = await db
      .from("post_queue")
      .update({ paused: Boolean(paused), pause_reason: null })
      .eq("id", true);
    if (error) throw new Error(error.message);
    return {};
  });
}

/** Records an approved reply or quote that is being finished in X's own window. */
export async function approveInX(
  id: string,
  text: string,
  kind: "reply" | "quote",
  target: string
): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const targetId = parsePostId(target);
    if (kind !== "reply" && kind !== "quote") return { error: "Unknown post type." };
    if (!targetId) return { error: "Enter a link to a post on X." };
    const problem = checkText(text);
    if (problem) return { error: problem };
    const claimed = await claim(db, id, {
      text: text.trim(),
      kind,
      target_post_id: targetId,
    });
    return claimed ? {} : { error: "This draft was already posted or changed. Reload." };
  });
}

export async function confirmPosted(id: string, posted: boolean): Promise<ActionResult> {
  return asAuthor(async (db) => {
    const { error } = await db
      .from("quote_drafts")
      .update(
        posted
          ? { status: "posted", posted_at: new Date().toISOString() }
          : { status: "draft" }
      )
      .eq("id", id)
      .eq("status", "posting");
    if (error) throw new Error(error.message);
    if (posted) updateTag(X_POSTS_TAG);
    return {};
  });
}
