import "server-only";
import { getAccessToken, type TokenStore } from "@/lib/x-oauth";

export type TrendingPost = { id: string; text: string; likes: number };

/** Popular recent posts that mention Marcus Aurelius. X bills per post returned. */
export async function findTrendingPosts(): Promise<TrendingPost[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) throw new Error("X_BEARER_TOKEN is not set.");
  const params = new URLSearchParams({
    query: '"Marcus Aurelius" lang:en -is:reply min_likes:20',
    sort_order: "relevancy",
    max_results: "20",
    "tweet.fields": "public_metrics,note_tweet",
  });
  const response = await fetch(
    `https://api.x.com/2/tweets/search/recent?${params}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw new Error(await describeXError(response));
  const body: {
    data?: {
      id: string;
      text: string;
      note_tweet?: { text: string };
      public_metrics?: { like_count: number };
    }[];
  } = await response.json();
  return (body.data ?? [])
    .map((post) => ({
      id: post.id,
      text: post.note_tweet?.text ?? post.text,
      likes: post.public_metrics?.like_count ?? 0,
    }))
    .sort((a, b) => b.likes - a.likes);
}

export type XProfile = {
  id: string;
  username: string;
  name: string;
  bio: string;
  followers: number;
  lastPostAt: string | null;
  lastPost: string;
  alreadyFollowed: boolean;
};

type ApiUser = {
  id: string;
  username: string;
  name: string;
  description?: string;
  protected?: boolean;
  most_recent_post_id?: string;
  most_recent_tweet_id?: string;
  connection_status?: string[];
  public_metrics?: { followers_count: number };
};
type ApiPost = { id: string; text: string; created_at?: string; author_id?: string };

const USER_FIELDS = "description,public_metrics,protected,connection_status";

async function getJson(path: string, query: Record<string, string>, token: string) {
  const response = await fetch(
    `https://api.x.com/2/${path}?${new URLSearchParams(query)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw new Error(await describeXError(response));
  return response.json();
}

function toProfile(user: ApiUser, post: ApiPost | undefined): XProfile {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    bio: user.description ?? "",
    followers: user.public_metrics?.followers_count ?? 0,
    lastPostAt: post?.created_at ?? null,
    lastPost: post?.text ?? "",
    alreadyFollowed: user.connection_status?.includes("following") ?? false,
  };
}

async function lookUpUsers(usernames: string[], token: string): Promise<XProfile[]> {
  const body: {
    data?: ApiUser[];
    includes?: { posts?: ApiPost[]; tweets?: ApiPost[] };
  } = await getJson(
    "users/by",
    {
      usernames: usernames.join(","),
      "user.fields": USER_FIELDS,
      expansions: "most_recent_post_id",
      "post.fields": "created_at,text",
    },
    token
  );
  const posts = [...(body.includes?.posts ?? []), ...(body.includes?.tweets ?? [])];
  return (body.data ?? [])
    .filter((user) => !user.protected)
    .map((user) => {
      const postId = user.most_recent_post_id ?? user.most_recent_tweet_id;
      return toProfile(user, posts.find((post) => post.id === postId));
    });
}

/** People whose posts with these phrases did well this week, so they are active. */
async function popularAuthors(
  phrases: string[],
  limit: number,
  token: string
): Promise<XProfile[]> {
  const body: { data?: ApiPost[]; includes?: { users?: ApiUser[] } } = await getJson(
    "tweets/search/recent",
    {
      query: `(${phrases.map((phrase) => `"${phrase}"`).join(" OR ")}) lang:en -is:reply -is:retweet min_likes:10`,
      sort_order: "relevancy",
      max_results: String(limit),
      expansions: "author_id",
      "tweet.fields": "created_at,author_id",
      "user.fields": USER_FIELDS,
    },
    token
  );
  return (body.includes?.users ?? [])
    .filter((user) => !user.protected)
    .map((user) =>
      toProfile(user, body.data?.find((post) => post.author_id === user.id))
    );
}

/** Profiles for these handles, plus people popular for these phrases. X bills per
 *  profile and post returned. Only the connected account's token can tell who is
 *  already followed. */
export async function findProfiles(
  tokens: TokenStore,
  usernames: string[],
  phrases: string[],
  searchLimit: number
): Promise<XProfile[]> {
  const token = await getAccessToken(tokens).catch(() => process.env.X_BEARER_TOKEN);
  if (!token) throw new Error("Connect the X account first.");
  const found = await Promise.all([
    usernames.length ? lookUpUsers(usernames, token) : [],
    phrases.length ? popularAuthors(phrases, searchLimit, token) : [],
  ]);
  return [...new Map(found.flat().map((user) => [user.id, user])).values()];
}

async function describeXError(response: Response): Promise<string> {
  if (response.status === 401) return "X didn't accept the site's access. Connect the X account again.";
  if (response.status === 402) return "X says the account is out of API credits.";
  if (response.status === 429) return "X rate limit reached. Try again later.";
  const body = await response.json().catch(() => null);
  return `X returned ${response.status}: ${body?.detail ?? body?.title ?? "no details"}`;
}

export type PublishResult =
  | { status: "posted"; id: string }
  | { status: "rejected"; error: string } // Definitely not posted.
  | { status: "unknown"; error: string }; // It may have been posted.

export async function publishPost(
  tokens: TokenStore,
  text: string
): Promise<PublishResult> {
  let token: string;
  try {
    token = await getAccessToken(tokens);
  } catch (error) {
    return {
      status: "rejected",
      error: error instanceof Error ? error.message : "X is not connected.",
    };
  }
  try {
    const response = await fetch("https://api.x.com/2/tweets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (response.status >= 500) {
      return { status: "unknown", error: await describeXError(response) };
    }
    if (!response.ok) {
      return { status: "rejected", error: await describeXError(response) };
    }
    const body: { data: { id: string } } = await response.json();
    return { status: "posted", id: body.data.id };
  } catch {
    return { status: "unknown", error: "X did not answer." };
  }
}
