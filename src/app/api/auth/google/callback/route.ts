import { AuthProvider } from "@prisma/client";
import { cookies } from "next/headers";
import { prisma } from "@/server/db/prisma";
import { getEnv, isGoogleOAuthConfigured } from "@/server/env";
import {
  createSessionToken,
  setSessionCookie,
} from "@/server/auth/session";
import { unavailable, badRequest } from "@/server/http/errors";
import { jsonError } from "@/server/http/response";
import { writeAuditLog } from "@/server/audit/log";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
} from "@/app/api/auth/google/route";

export async function GET(request: Request) {
  try {
    if (!isGoogleOAuthConfigured()) {
      throw unavailable("Google OAuth belum dikonfigurasi");
    }

    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code) throw badRequest("Kode OAuth tidak ada");
    if (!state) throw badRequest("State OAuth tidak ada");

    const jar = await cookies();
    const expectedState = jar.get(OAUTH_STATE_COOKIE)?.value;
    const codeVerifier = jar.get(OAUTH_VERIFIER_COOKIE)?.value;

    jar.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    jar.set(OAUTH_VERIFIER_COOKIE, "", { path: "/", maxAge: 0 });

    if (!expectedState || expectedState !== state) {
      throw badRequest("State OAuth tidak valid");
    }
    if (!codeVerifier) {
      throw badRequest("PKCE verifier tidak ditemukan");
    }

    const env = getEnv();
    const redirectUri = `${env.APP_URL}/api/auth/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      throw badRequest("Gagal menukar kode Google OAuth");
    }

    const tokenJson = (await tokenRes.json()) as { access_token: string };
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } }
    );
    if (!profileRes.ok) throw badRequest("Gagal membaca profil Google");

    const profile = (await profileRes.json()) as {
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    let user = await prisma.user.findUnique({
      where: { googleSub: profile.sub },
    });

    // Only link by email when Google confirms the address is verified
    if (!user && profile.email && profile.email_verified === true) {
      user = await prisma.user.findUnique({ where: { email: profile.email } });
    }

    if (!user) {
      user = await prisma.user.create({
        data: {
          googleSub: profile.sub,
          email:
            profile.email_verified === true ? profile.email : undefined,
          name: profile.name ?? "Pengguna Google",
          avatar: profile.picture,
          authProvider: AuthProvider.GOOGLE,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: profile.sub,
          email:
            profile.email_verified === true
              ? (profile.email ?? user.email)
              : user.email,
          name: profile.name ?? user.name,
          avatar: profile.picture ?? user.avatar,
          authProvider: AuthProvider.GOOGLE,
        },
      });
    }

    const session = await createSessionToken({
      userId: user.id,
      email: user.email,
    });
    await setSessionCookie(session);
    await writeAuditLog({ action: "GOOGLE_AUTH", actorId: user.id });

    return Response.redirect(`${env.APP_URL}/app`, 302);
  } catch (error) {
    return jsonError(error);
  }
}
