import "server-only";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Supabase client if the visitor is a listed author, otherwise null.
 *  Being signed in is not enough: anyone can create an account. */
export async function getAuthorClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: author } = await supabase
    .from("authors")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  return author ? supabase : null;
}

export type ActionResult = { error?: string; message?: string };
export type Db = NonNullable<Awaited<ReturnType<typeof getAuthorClient>>>;

/** Runs a server action for an author, then refreshes the page it belongs to.
 *  Actions can be called directly over HTTP, so each one must go through this. */
export async function runAsAuthor(
  path: string,
  run: (db: Db) => Promise<ActionResult>
): Promise<ActionResult> {
  const db = await getAuthorClient();
  if (!db) return { error: "Please sign in as an author." };
  try {
    return await run(db);
  } catch (error) {
    console.error("Admin action failed:", error);
    return {
      error: error instanceof Error ? error.message : "Something went wrong.",
    };
  } finally {
    revalidatePath(path);
  }
}
