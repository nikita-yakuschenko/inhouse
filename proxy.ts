import { NextResponse, type NextRequest } from "next/server";

import { publicBaseUrl } from "@/lib/auth/public-url";
import { readSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session-token";

const PUBLIC_PREFIXES = ["/login", "/api/auth"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Закрывает всё, кроме /login, /api/auth/* и статики. Здесь проверяется подпись
 * cookie; существование сессии в базе проверяет сервер уже внутри страницы.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) return NextResponse.next();
  if (readSessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value)) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", publicBaseUrl(request));

  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Всё с точкой в пути — статика из /public и /_next/_next/static.
  matcher: ["/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico|.*\\..*).*)"],
};
