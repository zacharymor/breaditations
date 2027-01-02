import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types";
import Link from "next/link";
import { repoPosts } from "../content/posts";
import XPosts from "@/components/XPosts";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: savedPosts } = await supabase
    .from("posts")
    .select("id, title, slug, excerpt, published_at")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .returns<Post[]>();
  const posts = Array.from(
    new Map([...repoPosts, ...(savedPosts ?? [])].map((post) => [post.slug, post])).values()
  ).sort((a, b) =>
    String(b.published_at).localeCompare(String(a.published_at))
  );

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://breaditations.com/#website",
        name: "Breaditations",
        url: "https://breaditations.com/",
        disambiguatingDescription: "A site of bread-themed philosophical quotes voiced by fictional Marcrust Doughrelius.",
        sameAs: "https://x.com/Breaditations",
        publisher: {
          "@type": "Organization",
          name: "Breaditations",
          url: "https://breaditations.com/",
          knowsLanguage: "en",
          slogan: "A little wisdom, a little dough, and a reminder not to take every loaf too seriously.",
          brand: {
            "@type": "Brand",
            name: "Breaditations",
            slogan: "A little wisdom, a little dough, and a reminder not to take every loaf too seriously.",
          },
        },
      },
      {
        "@type": "CollectionPage",
        name: "Breaditations",
        url: "https://breaditations.com/",
        genre: "Bread-themed philosophical quotes",
        relatedLink: "https://breaditations.com/posts/breaditations-meet-marcrust-doughrelius",
        abstract: "Bread-themed philosophical quotes from the fictional Marcrust Doughrelius. A little wisdom, a little dough, and a reminder not to take every loaf too seriously.",
        mentions: { "@type": "Person", name: "Marcrust Doughrelius" },
        hasPart: posts.map((post) => ({ "@id": `https://breaditations.com/posts/${post.slug}#post` })),
        significantLink: posts.map((post) => `https://breaditations.com/posts/${post.slug}`),
        isPartOf: { "@id": "https://breaditations.com/#website" },
        about: [
          {
            "@type": "Blog",
            "@id": "https://breaditations.com/#blog",
            name: "Breaditations",
            url: "https://breaditations.com/",
            blogPost: posts.map((post) => ({
              "@id": `https://breaditations.com/posts/${post.slug}#post`,
            })),
          },
          { "@type": "Thing", name: "Bread-themed philosophical quotes" },
        ],
        mainEntity: {
          "@type": "ItemList",
          itemListOrder: "https://schema.org/ItemListOrderDescending",
          numberOfItems: posts.length,
          itemListElement: posts.map((post, index) => ({
            "@id": `https://breaditations.com/posts/${post.slug}#list-item`,
            "@type": "ListItem",
            position: index + 1,
            ...(index > 0
              ? { previousItem: { "@id": `https://breaditations.com/posts/${posts[index - 1].slug}#list-item` } }
              : {}),
            ...(index < posts.length - 1
              ? { nextItem: { "@id": `https://breaditations.com/posts/${posts[index + 1].slug}#list-item` } }
              : {}),
            url: `https://breaditations.com/posts/${post.slug}`,
            item: { "@id": `https://breaditations.com/posts/${post.slug}#post` },
          })),
        },
      },
    ],
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <h1 className="text-3xl font-bold tracking-tight mb-2">Breaditations: Bread-Themed Quotes by Marcrust Doughrelius</h1>
      <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed mb-8">
        Bread-themed philosophical quotes from the fictional Marcrust Doughrelius.
        A little wisdom, a little dough, and a reminder not to take every loaf too seriously.
      </p>
      {!posts || posts.length === 0 ? (
        <p className="text-zinc-500">No posts yet. Check back soon.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {posts.map((post) => (
            <li key={post.id} className="py-6">
              <p className="text-xs text-zinc-500 mb-1">
                {post.published_at
                  ? new Date(post.published_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : ""}
              </p>
              <h2 className="text-xl font-semibold mb-1">
                <Link
                  href={`/posts/${post.slug}`}
                  className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {post.title}
                </Link>
              </h2>
              {post.excerpt && (
                <p className="text-zinc-600 dark:text-zinc-400 text-sm leading-relaxed">
                  {post.excerpt}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <XPosts />
    </div>
  );
}
