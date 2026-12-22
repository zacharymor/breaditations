import "server-only";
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
