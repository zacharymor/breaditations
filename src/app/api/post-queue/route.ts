import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { X_POSTS_TAG } from "@/lib/x";
import { publishPost } from "@/lib/x-api";
import type { TokenStore, XTokens } from "@/lib/x-oauth";

export const maxDuration = 60;

/** Called by the database timer. Posts the next queued post if one is due.
 *  The database checks the token; without it nothing here can read or change data. */
export async function POST(request: Request) {
  const token = request.headers.get("x-queue-token");
  if (!token) return Response.json({ error: "Not allowed." }, { status: 401 });

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );
  const { data: draft, error } = await db.rpc("post_queue_claim", { token });
  if (error) {
    const denied = error.code === "42501";
    if (!denied) console.error("Could not read the post queue:", error.message);
    return Response.json({ error: "Not allowed." }, { status: denied ? 401 : 500 });
  }
  if (!draft) return Response.json({ result: "nothing due" });

  const store: TokenStore = {
    async load() {
      const { data, error } = await db.rpc("post_queue_load_x", { token });
      if (error) throw new Error(error.message);
      return data as XTokens | null;
    },
    async save(tokens) {
      const { error } = await db.rpc("post_queue_save_x", {
        token,
        access: tokens.access_token,
        refresh: tokens.refresh_token,
        expires: tokens.expires_at,
      });
      if (error) throw new Error(error.message);
    },
  };
  const result = await publishPost(store, draft.text);
  const { error: saveError } = await db.rpc("post_queue_finish", {
    token,
    draft_id: draft.id,
    result: result.status,
    post_id: result.status === "posted" ? result.id : null,
    reason: result.status === "posted" ? null : result.error,
  });
  if (saveError) console.error("Could not save the queue result:", saveError.message);
  if (result.status === "posted") revalidateTag(X_POSTS_TAG, { expire: 0 });
  else console.error("Queued post not sent, queue paused:", result.error);
  return Response.json({ result: result.status });
}
