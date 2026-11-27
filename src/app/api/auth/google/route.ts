import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { getEnv, isGoogleOAuthConfigured } from "@/server/env";
import { unavailable } from "@/server/http/errors";
import { jsonError } from "@/server/http/response";

export const OAUTH_STATE_COOKIE = "kocok_oauth_state";
export const OAUTH_VERIFIER_COOKIE = "kocok_oauth_verifier";

function base64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function GET() {
  try {
    if (!isGoogleOAuthConfigured()) {
      throw unavailable(
        "Google OAuth belum dikonfigurasi. Set GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET."
      );
    }
    const env = getEnv();
    const redirectUri = `${env.APP_URL}/api/auth/google/callback`;

    const state = base64Url(randomBytes(32));
    const codeVerifier = base64Url(randomBytes(32));
    const codeChallenge = base64Url(
      createHash("sha256").update(codeVerifier).digest()
    );

    const jar = await cookies();
    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 60 * 10, // 10 minutes
    };
    jar.set(OAUTH_STATE_COOKIE, state, cookieOpts);
    jar.set(OAUTH_VERIFIER_COOKIE, codeVerifier, cookieOpts);

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      access_type: "online",
      prompt: "select_account",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    return Response.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      302
    );
  } catch (error) {
    return jsonError(error);
  }
}
