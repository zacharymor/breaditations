import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types";
import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("id, title, slug, published, published_at, created_at")
    .order("created_at", { ascending: false })
    .returns<Post[]>();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h1 className="text-2xl font-bold">Your Posts</h1>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/quotes"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            Quotes for X
          </Link>
          <Link
            href="/admin/follow"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            People to follow
          </Link>
          <Link
            href="/admin/posts/new"
            className="rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity"
          >
            New post
          </Link>
          <SignOutButton />
        </div>
      </div>

      {!posts || posts.length === 0 ? (
        <p className="text-zinc-500">No posts yet. Write your first breaditation!</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {posts.map((post) => (
            <li key={post.id} className="py-4 flex items-center justify-between gap-4">
              <div>
                <span
                  className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium mr-2 ${
                    post.published
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
                  }`}
                >
                  {post.published ? "Published" : "Draft"}
                </span>
                <span className="font-medium">{post.title}</span>
              </div>
              <Link
                href={`/admin/posts/${post.id}/edit`}
                className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors shrink-0"
              >
                Edit
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
