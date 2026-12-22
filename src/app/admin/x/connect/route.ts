import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthorClient } from "@/lib/auth";
import { authorizeUrl, OAUTH_COOKIE } from "@/lib/x-oauth";

/** Sends the author to X to approve posting. */
export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!(await getAuthorClient())) {
    return NextResponse.redirect(`${origin}/login`, 303);
  }
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  try {
    const response = NextResponse.redirect(
      authorizeUrl(`${origin}/admin/x/callback`, state, challenge),
      303
    );
    response.cookies.set(OAUTH_COOKIE, `${state}.${verifier}`, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/admin/x",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    console.error("Could not start connecting X:", error);
    return NextResponse.redirect(`${origin}/admin/quotes?x=setup`, 303);
  }
}
