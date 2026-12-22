import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  newSessionToken,
  signSessionValue,
} from "@/lib/auth/session-token";
import type { SessionUser } from "@/lib/auth/session-store";

const state = vi.hoisted(() => ({
  cookie: "",
  user: null as SessionUser | null,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => ({ value: state.cookie }),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("@/lib/auth/session-store", () => ({
  createSessionRecord: vi.fn(),
  revokeSession: vi.fn(),
  readSession: async () =>
    state.user ? { sessionId: "SESSION1", user: state.user } : null,
}));

const {
  getAdminUser,
  getSessionUser,
  requireAdminUser,
  requireAppRole,
  requireSessionUser,
} = await import("@/lib/auth/session");

function user(role: SessionUser["role"]): SessionUser {
  return {
    id: "USER0001",
    organizationId: "ORG00001",
    name: "Иван Иванов",
    email: "ivanov@example.com",
    role,
    photoUrl: null,
  };
}

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret-0123456789abcdef0123456789";
  state.cookie = signSessionValue(newSessionToken());
  state.user = null;
});

describe("проверки доступа", () => {
  it("без сессии отправляет на /login", async () => {
    await expect(requireSessionUser()).rejects.toThrow("redirect:/login");
    expect(await getSessionUser()).toBeNull();
  });

  it("не пускает сметчика и оператора на админскую страницу", async () => {
    state.user = user("estimator");
    await expect(requireAdminUser()).rejects.toThrow("notFound");

    state.user = user("operator");
    await expect(requireAdminUser()).rejects.toThrow("notFound");
  });

  it("пускает администратора на админскую страницу", async () => {
    state.user = user("admin");

    await expect(requireAdminUser()).resolves.toMatchObject({ role: "admin" });
    expect(await getAdminUser()).toMatchObject({ role: "admin" });
  });

  it("администратор проходит проверки сметчика и оператора", async () => {
    state.user = user("admin");

    await expect(requireAppRole("estimator")).resolves.toBe("admin");
    await expect(requireAppRole("operator")).resolves.toBe("admin");
  });

  it("оператор уходит с рабочих страниц сметчика на /operator", async () => {
    state.user = user("operator");

    await expect(requireAppRole("estimator")).rejects.toThrow("redirect:/operator");
  });

  it("сметчик уходит со страниц оператора на /", async () => {
    state.user = user("estimator");

    await expect(requireAppRole("operator")).rejects.toThrow("redirect:/");
  });
});
