import { X_HANDLE } from "@/content/x-posts";
import { getXPosts } from "@/lib/x";

const profileUrl = `https://x.com/${X_HANDLE}`;

export default async function XPosts() {
  const posts = await getXPosts();
  if (posts.length === 0) return null;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": posts.map((post) => ({
      "@type": "SocialMediaPosting",
      headline: post.text,
      datePublished: post.date,
      url: `${profileUrl}/status/${post.id}`,
      author: { "@type": "Organization", name: X_HANDLE, url: profileUrl },
    })),
  };

  return (
    <section
      aria-labelledby="x-posts-heading"
      className="mt-10 border-t border-zinc-200 dark:border-zinc-800 pt-10"
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <h2 id="x-posts-heading" className="text-2xl font-bold tracking-tight">
          Posts on X
        </h2>
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          Follow @{X_HANDLE}
        </a>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {posts.map((post) => (
          <li key={post.id}>
            <a
              href={`${profileUrl}/status/${post.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full flex-col rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
            >
              <p className="leading-relaxed whitespace-pre-line break-words">{post.text}</p>
              {post.tags.length > 0 && (
                <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
                  {post.tags.map((tag) => `#${tag}`).join(" ")}
                </p>
              )}
              <time
                dateTime={post.date}
                className="mt-auto pt-3 text-xs text-zinc-500"
              >
                {new Date(post.date).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
