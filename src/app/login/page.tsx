"use client";

import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function GoogleError() {
  if (!useSearchParams().has("error")) return null;
  return (
    <p role="alert" className="text-red-500 text-sm mt-3">
      Google sign-in didn&apos;t work. Please try again.
    </p>
  );
}

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleGoogle() {
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
    }
  }

  return (
    <div className="max-w-sm mx-auto mt-16">
      <h1 className="text-2xl font-bold mb-2">Welcome back, Marcrust</h1>
      <p className="text-zinc-500 text-sm mb-8">Sign in to write your breaditations.</p>
      <button
        type="button"
        onClick={handleGoogle}
        disabled={loading}
        className="w-full rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        {loading ? "Opening Google…" : "Continue with Google"}
      </button>
      <Suspense>
        <GoogleError />
      </Suspense>
      {error && <p role="alert" className="text-red-500 text-sm mt-3">{error}</p>}
    </div>
  );
}
