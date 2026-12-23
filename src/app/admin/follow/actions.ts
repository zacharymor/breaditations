"use server";

import { runAsAuthor, type ActionResult } from "@/lib/auth";
import {
  PER_RUN,
  pickProfiles,
  suggestHandles,
} from "@/lib/follow-finder";
import { FOLLOW_TOPICS, type FollowTopic } from "@/lib/follow-topics";
import { findProfiles } from "@/lib/x-api";
import { authorTokens } from "@/lib/x-oauth";

const PATH = "/admin/follow";

export async function findPeople(topic: FollowTopic): Promise<ActionResult> {
  return runAsAuthor(PATH, async (db) => {
    if (!Object.hasOwn(FOLLOW_TOPICS, topic)) return { error: "Unknown topic." };
    const { data: rows, error } = await db
      .from("follow_suggestions")
      .select("x_user_id, username, topic, status")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);

    const ideas = await suggestHandles(
      topic,
      rows.map((row) => row.username),
      rows
        .filter((row) => row.topic === topic && row.status === "followed")
        .slice(0, 30)
        .map((row) => row.username)
    );
    const seen = new Set(rows.map((row) => row.x_user_id));
    const profiles = (
      await findProfiles(authorTokens(db), ideas.usernames, ideas.phrases, PER_RUN[topic].posts)
    ).filter((profile) => !seen.has(profile.id));
    if (profiles.length === 0) return { message: "Nobody new this time. Try again." };

    const picks = await pickProfiles(
      topic,
      profiles.filter((profile) => !profile.alreadyFollowed)
    );
    const { error: saveError } = await db.from("follow_suggestions").upsert(
      profiles.map((profile) => ({
        x_user_id: profile.id,
        topic,
        username: profile.username,
        name: profile.name,
        bio: profile.bio,
        followers: profile.followers,
        last_post_at: profile.lastPostAt,
        reason: picks.get(profile.id) ?? "",
        status: profile.alreadyFollowed
          ? "followed"
          : picks.has(profile.id)
            ? "suggested"
            : "rejected",
      })),
      { onConflict: "x_user_id", ignoreDuplicates: true }
    );
    if (saveError) throw new Error(saveError.message);
    return {
      message: picks.size
        ? `Found ${picks.size} new ${picks.size === 1 ? "account" : "accounts"} to look at.`
        : "Checked some accounts, but none were a good fit. Try again.",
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
