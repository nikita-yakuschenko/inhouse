import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { proxy } from "../../proxy";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session-token";

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret-0123456789abcdef0123456789";
});

function request(path: string, session?: string) {
  const headers = new Headers();
  if (session) {
    headers.set("cookie", `${SESSION_COOKIE_NAME}=${session}`);
  }

  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

function location(response: Response) {
  return new URL(response.headers.get("location") ?? "", "http://localhost:3000").pathname;
}

describe("proxy", () => {
  it("редиректит неавторизованный запрос на /login", () => {
    const response = proxy(request("/projects/PRJTEST1"));

    expect(response.status).toBe(307);
    expect(location(response)).toBe("/login");
  });

  it("закрывает API без сессии", () => {
    expect(location(proxy(request("/catalog/materials")))).toBe("/login");
  });

  it("пропускает запрос с валидной сессией", () => {
    const session = signSessionToken({ userId: "USER0001", expiresAt: Date.now() + 60_000 });
    const response = proxy(request("/projects/PRJTEST1", session));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("редиректит запрос с просроченной или подделанной сессией", () => {
    const expired = signSessionToken({ userId: "USER0001", expiresAt: Date.now() - 1_000 });

    expect(location(proxy(request("/", expired)))).toBe("/login");
    expect(location(proxy(request("/", "USER0001.99999999999999.forged")))).toBe("/login");
  });

  it("не трогает /login и /api/auth/*", () => {
    expect(proxy(request("/login")).headers.get("location")).toBeNull();
    expect(proxy(request("/api/auth/b24/start")).headers.get("location")).toBeNull();
    expect(proxy(request("/api/auth/logout")).headers.get("location")).toBeNull();
  });
});
