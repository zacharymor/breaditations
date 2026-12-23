import Link from "next/link";
import { FollowDesk } from "@/components/FollowDesk";
import { getAuthorClient } from "@/lib/auth";
import type { FollowSuggestion } from "@/types";

// Two Claude calls and an X lookup can take a minute or two.
export const maxDuration = 300;

export default async function FollowPage() {
  const db = await getAuthorClient();
  if (!db) {
    return (
      <p className="text-zinc-500">
        This account isn&apos;t listed as an author, so it can&apos;t use this page.
      </p>
    );
  }
  const { data: people, error } = await db
    .from("follow_suggestions")
    .select("x_user_id, topic, username, name, bio, followers, last_post_at, reason, status")
    .in("status", ["suggested", "followed"])
    .order("followers", { ascending: false })
    .returns<FollowSuggestion[]>();

  return (
    <div>
      <Link
        href="/admin"
        className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
      >
        ← Admin
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-6">People to follow</h1>
      {error ? (
        <p className="text-red-500 text-sm">Could not load people: {error.message}</p>
      ) : (
        <FollowDesk people={people ?? []} />
      )}
    </div>
  );
}
