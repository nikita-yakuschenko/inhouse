import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import {
  buildAuthorizeUrl,
  readB24Config,
  resolveRedirectUri,
  STATE_COOKIE_NAME,
} from "@/lib/auth/b24";
import { publicBaseUrl } from "@/lib/auth/public-url";
import { isSecureRequest } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  let authorizeUrl: string;

  try {
    const state = randomBytes(16).toString("base64url");
    authorizeUrl = buildAuthorizeUrl(
      readB24Config(),
      resolveRedirectUri(request),
      state,
    );

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(STATE_COOKIE_NAME, state, {
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });

    return response;
  } catch (error) {
    console.error("b24 start failed", error);
    return NextResponse.redirect(new URL("/login?error=config", publicBaseUrl(request)));
  }
}
