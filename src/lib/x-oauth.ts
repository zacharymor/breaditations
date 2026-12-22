import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { X_HANDLE, X_USER_ID } from "@/content/x-posts";

const SCOPES = "tweet.read tweet.write users.read offline.access";

/** Name of the short-lived cookie that ties X's answer to this browser. */
export const OAUTH_COOKIE = "x_oauth";

function getClient() {
  const { X_CLIENT_ID: id, X_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) {
    throw new Error("X_CLIENT_ID and X_CLIENT_SECRET are not set.");
  }
  return { id, secret };
}

export function authorizeUrl(redirectUri: string, state: string, challenge: string) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: getClient().id,
    redirect_uri: redirectUri,
    scope: SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `https://x.com/i/oauth2/authorize?${params}`;
}

async function requestToken(params: Record<string, string>) {
  const { id, secret } = getClient();
  const response = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
    },
    body: new URLSearchParams(params),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`X refused the connection (${response.status}). Connect the X account again.`);
  }
  const body: { access_token: string; refresh_token?: string; expires_in: number } =
    await response.json();
  if (!body.refresh_token) throw new Error("X did not grant lasting access.");
  return {
    access_token: body.access_token,
    refresh_token: body.refresh_token,
    expires_at: new Date(Date.now() + body.expires_in * 1000).toISOString(),
  };
}

export async function connectAccount(
  db: SupabaseClient,
  code: string,
  verifier: string,
  redirectUri: string
) {
  const tokens = await requestToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });
  const response = await fetch("https://api.x.com/2/users/me", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`X could not confirm the account (${response.status}).`);
  const { data }: { data: { id: string; username: string } } = await response.json();
  if (data.id !== X_USER_ID) {
    throw new Error(`That was @${data.username}. Switch to @${X_HANDLE} on X and try again.`);
  }
  const { error } = await db.from("x_connection").upsert({ id: true, ...tokens });
  if (error) throw new Error(error.message);
}

export type XTokens = { access_token: string; refresh_token: string; expires_at: string };

/** Where the X tokens are kept. Authors and the queue timer reach them differently. */
export type TokenStore = {
  load(): Promise<XTokens | null>;
  save(tokens: XTokens): Promise<void>;
};

/** Tokens as read and saved by a signed-in author. */
export function authorTokens(db: SupabaseClient): TokenStore {
  return {
    async load() {
      const { data, error } = await db
        .from("x_connection")
        .select("access_token, refresh_token, expires_at")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async save(tokens) {
      const { error } = await db.from("x_connection").update(tokens).eq("id", true);
      if (error) throw new Error(error.message);
    },
  };
}

/** A working access token, renewed when it is about to run out. */
export async function getAccessToken(store: TokenStore): Promise<string> {
  const data = await store.load();
  if (!data) throw new Error("Connect the X account first.");
  if (Date.parse(data.expires_at) > Date.now() + 60_000) return data.access_token;

  // X replaces the refresh token each time, so the new one must be saved.
  const tokens = await requestToken({
    grant_type: "refresh_token",
    refresh_token: data.refresh_token,
  });
  await store.save(tokens);
  return tokens.access_token;
}
