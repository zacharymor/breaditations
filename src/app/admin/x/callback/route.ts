import { NextResponse, type NextRequest } from "next/server";
import { getAuthorClient } from "@/lib/auth";
import { connectAccount, OAUTH_COOKIE } from "@/lib/x-oauth";

/** X sends the author back here with a one-time code. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const db = await getAuthorClient();
  if (!db) return NextResponse.redirect(`${origin}/login`);

  const [state, verifier] = (request.cookies.get(OAUTH_COOKIE)?.value ?? "").split(".");
  const code = searchParams.get("code");
  let outcome = "connected";
  if (!code || !state || !verifier || searchParams.get("state") !== state) {
    outcome = "cancelled";
  } else {
    try {
      await connectAccount(db, code, verifier, `${origin}/admin/x/callback`);
    } catch (error) {
      console.error("Could not connect X:", error);
      outcome =
        error instanceof Error && error.message.startsWith("That was @")
          ? "wrong-account"
          : "failed";
    }
  }
  const response = NextResponse.redirect(`${origin}/admin/quotes?x=${outcome}`);
  response.cookies.set(OAUTH_COOKIE, "", { path: "/admin/x", maxAge: 0 });
  return response;
}
