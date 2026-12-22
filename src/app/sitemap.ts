import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { repoPosts } from "../content/posts";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: "https://breaditations.com/" },
  ];

  {
    const { data: savedData } = await (await createClient())
      .from("posts")
      .select("slug")
      .eq("published", true);
    const data = [...repoPosts, ...(savedData ?? [])];
    for (const row of data ?? []) {
      entries.push({ url: `https://breaditations.com/posts/${encodeURIComponent(String(row["slug"]))}` });
    }
  }

  return entries;
}
