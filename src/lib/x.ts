import "server-only";
import { unstable_cache } from "next/cache";
import { X_USER_ID, xPosts, type XPost } from "@/content/x-posts";

const POSTS_SHOWN = 4;
const REFRESH_SECONDS = 60 * 60;
export const X_POSTS_TAG = "x-posts";

type ApiPost = {
  id: string;
  text: string;
  created_at: string;
  entities?: {
    urls?: { url: string; display_url?: string; media_key?: string }[];
  };
};

function toXPost(post: ApiPost): XPost {
  let text = post.text;
  // X shortens every link to t.co. Show the real address, and drop media links.
  for (const link of post.entities?.urls ?? []) {
    text = text.replaceAll(
      link.url,
      link.media_key ? "" : (link.display_url ?? link.url)
    );
  }
  text = text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

  // Hashtags at the end of a post are shown on their own line.
  const trailing = text.match(/(?:(?:^|\s+)#[\p{L}\p{N}_]+)+$/u)?.[0] ?? "";
  return {
    id: post.id,
    date: post.created_at.slice(0, 10),
    text: text.slice(0, text.length - trailing.length).trim(),
    tags: trailing.split(/\s+/).filter(Boolean).map((tag) => tag.slice(1)),
  };
}

// Failures are cached too, so an X outage or an empty credit balance
// doesn't slow down every visit.
const fetchLatest = unstable_cache(
  async (): Promise<XPost[]> => {
    const params = new URLSearchParams({
      max_results: "5", // The API's minimum. X bills per post returned.
      exclude: "replies,retweets",
      "tweet.fields": "created_at,entities",
    });
    try {
      const response = await fetch(
        `https://api.x.com/2/users/${X_USER_ID}/tweets?${params}`,
        {
          headers: { Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` },
          cache: "no-store",
          signal: AbortSignal.timeout(3000),
        }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body: { data?: ApiPost[] } = await response.json();
      return (body.data ?? []).map(toXPost);
    } catch (error) {
      console.error("Could not load posts from X, using saved posts:", error);
      return [];
    }
  },
  ["x-latest-posts"],
  { revalidate: REFRESH_SECONDS, tags: [X_POSTS_TAG] }
);

/** Latest posts from X, topped up with the saved ones in content/x-posts.ts. */
export async function getXPosts(): Promise<XPost[]> {
  const latest = process.env.X_BEARER_TOKEN ? await fetchLatest() : [];
  const savedIds = new Set(xPosts.map((post) => post.id));
  return [...xPosts, ...latest.filter((post) => !savedIds.has(post.id))]
    .sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? 1 : -1))
    .slice(0, POSTS_SHOWN);
}
