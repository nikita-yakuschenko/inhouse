import { NextResponse, type NextRequest } from "next/server";

import { ROLE_COOKIE_NAME } from "@/lib/auth/roles";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session-token";

export async function POST(request: NextRequest) {
  // 303: после POST браузер должен открыть /login методом GET.
  const response = NextResponse.redirect(new URL("/login", request.url), 303);

  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(ROLE_COOKIE_NAME);

  return response;
}
