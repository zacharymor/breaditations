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
  status: "draft" | "posting" | "posted" | "discarded";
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
