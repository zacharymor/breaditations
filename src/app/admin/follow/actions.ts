"use server";

import { runAsAuthor, type ActionResult } from "@/lib/auth";
import {
  searchForPeople,
  type FollowList,
  type KnownPerson,
} from "@/lib/follow-finder";
import { FOLLOW_TOPICS, type FollowTopic } from "@/lib/follow-topics";
import { getReadToken } from "@/lib/x-api";
import { authorTokens } from "@/lib/x-oauth";

const PATH = "/admin/follow";

export async function findPeople(topic: FollowTopic): Promise<ActionResult> {
  return runAsAuthor(PATH, async (db) => {
    if (!Object.hasOwn(FOLLOW_TOPICS, topic)) return { error: "Unknown topic." };
    const { data: people, error } = await db
      .from("follow_suggestions")
      .select("x_user_id, username, topic, status, lists_read_at")
      .order("updated_at", { ascending: false })
      .limit(5000)
      .returns<KnownPerson[]>();
    if (error) throw new Error(error.message);
    const { data: lists, error: listError } = await db
      .from("follow_lists")
      .select("list_id, name, members, found, last_searched_at")
      .eq("topic", topic)
      .returns<FollowList[]>();
    if (listError) throw new Error(listError.message);

    const check = ({ error }: { error: { message: string } | null }) => {
      if (error) throw new Error(error.message);
    };
    const found = await searchForPeople(
      topic,
      people,
      lists,
      {
        async saveLists(rows) {
          if (rows.length === 0) return;
          check(
            await db.from("follow_lists").upsert(
              rows.map((row) => ({ ...row, topic })),
              { onConflict: "topic,list_id" }
            )
          );
        },
        async markListsRead(id) {
          check(
            await db
              .from("follow_suggestions")
              .update({ lists_read_at: new Date().toISOString() })
              .eq("x_user_id", id)
          );
        },
        async savePeople(rows) {
          if (rows.length === 0) return;
          check(
            await db.from("follow_suggestions").upsert(
              rows.map((row) => ({
                x_user_id: row.id,
                topic: row.topic,
                username: row.username,
                name: row.name,
                bio: row.bio,
                followers: row.followers,
                last_post_at: row.lastPostAt,
                reason: row.reason,
                status: row.status,
              })),
              { onConflict: "x_user_id", ignoreDuplicates: true }
            )
          );
        },
      },
      await getReadToken(authorTokens(db))
    );
    return {
      message: found
        ? `Found ${found} new ${found === 1 ? "account" : "accounts"} to look at.`
        : "Nobody new this time. Following a few more people gives the next search more to go on.",
    };
  });
}

export async function setFollowStatus(
  id: string,
  status: "suggested" | "followed" | "skipped"
): Promise<ActionResult> {
  return runAsAuthor(PATH, async (db) => {
    if (!["suggested", "followed", "skipped"].includes(status)) {
      return { error: "Unknown status." };
    }
    const { error } = await db
      .from("follow_suggestions")
      .update({ status })
      .eq("x_user_id", id);
    if (error) throw new Error(error.message);
    return {};
  });
}
