import { NextResponse, type NextRequest } from "next/server";

import {
  exchangeCodeForToken,
  fetchProfile,
  readB24Config,
  STATE_COOKIE_NAME,
} from "@/lib/auth/b24";
import { resolveB24User } from "@/lib/auth/b24-users";
import { publicBaseUrl } from "@/lib/auth/public-url";
import { buildSessionCookie, isSecureRequest } from "@/lib/auth/session";

function failure(request: NextRequest, reason: string) {
  const url = new URL("/login", publicBaseUrl(request));
  url.searchParams.set("error", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const expectedState = request.cookies.get(STATE_COOKIE_NAME)?.value;

  if (!code) return failure(request, searchParams.get("error") ? "oauth_failed" : "missing_code");
  if (!state || !expectedState || state !== expectedState) return failure(request, "state");

  try {
    // Время жизни кода — 30 секунд, обмениваем сразу.
    const token = await exchangeCodeForToken(readB24Config(), code);
    const profile = await fetchProfile(token);
    const resolved = await resolveB24User(profile);

    if (!resolved.ok) return failure(request, resolved.reason);

    const response = NextResponse.redirect(
      new URL(resolved.user.role === "operator" ? "/operator" : "/", publicBaseUrl(request)),
    );

    const cookie = await buildSessionCookie(
      resolved.user,
      {
        userAgent: request.headers.get("user-agent"),
        ip: request.headers.get("x-forwarded-for"),
      },
      isSecureRequest(request),
    );
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    response.cookies.delete(STATE_COOKIE_NAME);

    return response;
  } catch (error) {
    console.error("b24 callback failed", error);
    return failure(request, "oauth_failed");
  }
}
