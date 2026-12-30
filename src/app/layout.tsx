import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Analytics from "@/components/Analytics";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Breaditations: Bread-Themed Quotes by Marcrust Doughrelius",
  robots: { googleBot: { "max-image-preview": "large" } },
  description: "Find philosophical quotes breadified as if spoken by fictional character Marcrust Doughrelius, offering a playful, bread-themed take on familiar ideas.",
  metadataBase: new URL("https://breaditations.com"),
  alternates: { canonical: "https://breaditations.com/" },
  openGraph: { type: "website", siteName: "Breaditations", url: "./" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
        <nav className="border-b border-zinc-200 dark:border-zinc-800">
          <div className="max-w-3xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-y-2">
            <a href="/" className="text-lg font-semibold tracking-tight">
              Breaditations
            </a>
            <div className="flex gap-4 text-sm text-zinc-600 dark:text-zinc-400">
              <a href="/" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
                Bread-themed quotes
              </a>
              <a href="/posts/breaditations-meet-marcrust-doughrelius" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
                Meet Marcrust
              </a>
            </div>
          </div>
        </nav>
        <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-10">
          {children}
        </main>
        <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6 text-center text-sm text-zinc-500">
          Published by Breaditations. Voiced by the fictional{" "}
          <a href="/posts/breaditations-meet-marcrust-doughrelius" className="underline hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            Marcrust Doughrelius
          </a>.
          <br />
          <a href="https://www.google.com/preferences/favorites?q=breaditations.com" className="underline hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            Add to favorites
          </a>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
