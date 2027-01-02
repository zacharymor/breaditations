import { createClient } from "@/lib/supabase/server";
import type { Post } from "@/types";
import { notFound } from "next/navigation";
import { repoPosts } from "../../../content/posts";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: savedPost } = await supabase
    .from("posts")
    .select("title, excerpt, content, published_at")
    .eq("slug", slug)
    .eq("published", true)
    .single<Pick<Post, "title" | "excerpt" | "content" | "published_at">>();
  const post = savedPost ?? repoPosts.find((item) => item.slug === slug) ?? null;

  if (!post) return {};
  return {
    title: post.title,
    description: [
      "Voiced by fictional Marcrust Doughrelius.",
      post.published_at
        ? `Published ${new Date(post.published_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          })}.`
        : "",
      post.excerpt ?? post.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160),
    ]
      .filter(Boolean)
      .join(" "),
    alternates: { canonical: `https://breaditations.com/posts/${slug}` },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: savedPost } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("published", true)
    .single<Post>();
  const post = savedPost ?? repoPosts.find((item) => item.slug === slug) ?? null;

  if (!post) notFound();

  const articleBody = post.content.replace(/<[^>]*>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `https://breaditations.com/posts/${slug}`,
        breadcrumb: { "@id": `https://breaditations.com/posts/${slug}#breadcrumb` },
        mainContentOfPage: { "@type": "WebPageElement", cssSelector: "article" },
        accessibilitySummary: "The page presents the post as text with a visible heading and labeled breadcrumb navigation.",
        mainEntity: { "@id": `https://breaditations.com/posts/${slug}#post` },
      },
      {
        "@type": "BlogPosting",
        "@id": `https://breaditations.com/posts/${slug}#post`,
        isPartOf: {
          "@type": "Blog",
          "@id": "https://breaditations.com/#blog",
          name: "Breaditations",
          url: "https://breaditations.com/",
        },
        accessMode: "textual",
        accessModeSufficient: { "@type": "ItemList", itemListElement: ["textual"] },
        articleBody,
        wordCount: articleBody.split(/\s+/).filter(Boolean).length,
        headline: post.title,
        creditText: "Published by Breaditations. Voiced by the fictional Marcrust Doughrelius.",
        inLanguage: "en",
        isAccessibleForFree: true,

        keywords: ["bread-themed quotes", "philosophy"],
        provider: {
          "@type": "Organization",
          name: "Breaditations",
          url: "https://breaditations.com/",
        },
        publisher: {
          "@type": "Organization",
          name: "Breaditations",
          url: "https://breaditations.com/",
        },
        about:
          slug === "breaditations-meet-marcrust-doughrelius"
            ? {
                "@type": "Person",
                name: "Marcrust Doughrelius",
                givenName: "Marcrust",
                familyName: "Doughrelius",
                knowsAbout: "bread-themed philosophical quotes",
                knowsLanguage: "en",
                brand: { "@type": "Brand", name: "Breaditations" },
              }
            : undefined,
        name: post.title,
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["article > h1"],
        },
        dateCreated: post.created_at,
        ...(post.updated_at !== post.created_at ? { dateModified: post.updated_at } : {}),
        datePublished: post.published_at ?? undefined,
        publication: post.published_at ? { "@type": "PublicationEvent", startDate: post.published_at, publishedBy: { "@type": "Organization", name: "Breaditations", url: "https://breaditations.com/" } } : undefined,
        url: `https://breaditations.com/posts/${slug}`,
        mainEntityOfPage: `https://breaditations.com/posts/${slug}`, 
      },
      {
        "@type": "BreadcrumbList",
        "@id": `https://breaditations.com/posts/${slug}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://breaditations.com/" },
          { "@type": "ListItem", position: 2, name: post.title, item: `https://breaditations.com/posts/${slug}` },
        ],
      },
    ],
  };

  return (
    <article className="prose dark:prose-invert max-w-none">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="not-prose mb-4 text-sm text-zinc-500">
        <ol className="flex items-center gap-2">
          <li><a href="/" className="underline hover:text-zinc-900 dark:hover:text-zinc-100">Home</a></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{post.title}</li>
        </ol>
      </nav>
      {post.published_at && (
        <p className="text-sm text-zinc-500 not-prose mb-2">
          Published{" "}
          <time dateTime={post.published_at}>
            {new Date(post.published_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </p>
      )}
      <p className="text-sm text-zinc-500 not-prose mb-2">
        Created{" "}
        <time dateTime={post.created_at}>
          {new Date(post.created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          })}
        </time>
      </p>
      {post.updated_at !== post.created_at && (
        <p className="text-sm text-zinc-500 not-prose mb-2">
          Updated{" "}
          <time dateTime={post.updated_at}>
            {new Date(post.updated_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </p>
      )}
      <h1 className="text-3xl font-bold tracking-tight mb-2">{post.title}</h1>
      <p className="text-sm text-zinc-500 not-prose mb-6">
        Published by Breaditations. Voiced by the fictional Marcrust Doughrelius.
      </p>
      <div
        className="text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap"
        dangerouslySetInnerHTML={{ __html: post.content }}
      />
    </article>
  );
}
