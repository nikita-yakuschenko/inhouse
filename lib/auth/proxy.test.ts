import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { proxy } from "../../proxy";
import {
  newSessionToken,
  SESSION_COOKIE_NAME,
  signSessionValue,
} from "@/lib/auth/session-token";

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

  it("пропускает запрос с подписанной сессией", () => {
    const response = proxy(request("/projects/PRJTEST1", signSessionValue(newSessionToken())));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("редиректит запрос с подделанной сессией", () => {
    const value = signSessionValue(newSessionToken());
    const [token, signature] = value.split(".");
    const forged = `${token}.${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;

    expect(location(proxy(request("/", forged)))).toBe("/login");
    expect(location(proxy(request("/", `${newSessionToken()}.${signature}`)))).toBe("/login");
  });

  it("не трогает /login и /api/auth/*", () => {
    expect(proxy(request("/login")).headers.get("location")).toBeNull();
    expect(proxy(request("/api/auth/b24/start")).headers.get("location")).toBeNull();
    expect(proxy(request("/api/auth/b24/install")).headers.get("location")).toBeNull();
    expect(proxy(request("/api/auth/logout")).headers.get("location")).toBeNull();
  });

  it("уводит на публичный /login через APP_ORIGIN, а не на localhost", () => {
    process.env.APP_ORIGIN = "https://smartcut.local01";

    try {
      expect(proxy(request("/projects/PRJTEST1")).headers.get("location")).toBe(
        "https://smartcut.local01/login",
      );
    } finally {
      delete process.env.APP_ORIGIN;
    }
  });
});
