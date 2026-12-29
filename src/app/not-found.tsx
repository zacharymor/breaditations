import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20">
      <h1 className="text-4xl font-bold mb-4">404 — Page not found</h1>
      <p className="text-zinc-600 dark:text-zinc-400 mb-6">
        Sorry, we couldn’t find the page you were looking for. Even the best
        bakers lose a few crumbs along the way.
      </p>
      <p className="mb-3">Perhaps a little wisdom from Marcrust instead?</p>
      <ul className="space-y-2 mb-6">
        <li>
          <Link
            href="/posts/breaditations-on-patience-sourdough-wisdom-for-w"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Breaditations on Patience: Sourdough Wisdom for Waiting Out a Slow Rise
          </Link>
        </li>
        <li>
          <Link
            href="/posts/breaditations-on-comparison-your-neighbor-s-loaf"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            Breaditations on Comparison: Your Neighbor’s Loaf Is Not Your Clock
          </Link>
        </li>
      </ul>
      <Link
        href="/"
        className="text-blue-600 dark:text-blue-400 hover:underline"
      >
        Back to bread-themed quotes
      </Link>
    </div>
  );
}
