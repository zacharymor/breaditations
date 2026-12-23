export type Post = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DraftKind = "post" | "reply" | "quote";

export type QuoteDraft = {
  id: string;
  quote_id: string;
  text: string;
  status: "draft" | "queued" | "posting" | "posted" | "discarded";
  kind: DraftKind;
  target_post_id: string | null;
  x_post_id: string | null;
  created_at: string;
};

export type Quote = {
  id: string;
  text: string;
  source: string | null;
  attribution: "likely" | "doubtful" | "unchecked";
  trending_post_id: string | null;
  trending_likes: number | null;
  quote_drafts: QuoteDraft[];
};

export type PostQueue = {
  interval_minutes: number;
  paused: boolean;
  pause_reason: string | null;
  last_attempt_at: string | null;
};

export type QueuedPost = { id: string; text: string };

export type FollowSuggestion = {
  x_user_id: string;
  topic: "philosophy" | "bread";
  username: string;
  name: string;
  bio: string;
  followers: number;
  last_post_at: string | null;
  reason: string;
  status: "suggested" | "followed" | "skipped" | "rejected";
};
