import { NextResponse, type NextRequest } from "next/server";

import { publicBaseUrl } from "@/lib/auth/public-url";
import { revokeCurrentSession } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session-token";

export async function POST(request: NextRequest) {
  // 303: после POST браузер должен открыть /login методом GET.
  const response = NextResponse.redirect(new URL("/login", publicBaseUrl(request)), 303);

  try {
    await revokeCurrentSession();
  } catch (error) {
    console.error("logout failed", error);
  }

  response.cookies.delete(SESSION_COOKIE_NAME);

  return response;
}
