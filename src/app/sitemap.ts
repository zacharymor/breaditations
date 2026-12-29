import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { repoPosts } from "../content/posts";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: "https://breaditations.com/" },
  ];

  for (const row of repoPosts) {
    entries.push({ url: `https://breaditations.com/posts/${encodeURIComponent(String(row["slug"]))}` });
  }

  const { data: savedData } = await (await createClient())
    .from("posts")
    .select("slug, updated_at")
    .eq("published", true);
  for (const row of savedData ?? []) {
    entries.push({
      url: `https://breaditations.com/posts/${encodeURIComponent(String(row["slug"]))}`,
      ...(row.updated_at ? { lastModified: row.updated_at } : {}),
    });
  }

  return [...new Map(entries.map((entry) => [entry.url, entry] as const)).values()];
}
