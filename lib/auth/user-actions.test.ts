import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  actor: null as { id: string; role: string } | null,
}));

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
}));

const sessionStore = vi.hoisted(() => ({
  syncUserSessions: vi.fn(),
  deleteUserSessions: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getAdminUser: async () => state.actor,
}));

vi.mock("@/lib/auth/session-store", () => sessionStore);
vi.mock("@/lib/db/prisma", () => ({ default: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { setUserActive, setUserRole } = await import("@/features/auth/user-actions");

beforeEach(() => {
  vi.clearAllMocks();
  state.actor = { id: "ADMIN001", role: "admin" };
  prismaMock.user.update.mockResolvedValue({});
  prismaMock.user.count.mockResolvedValue(2);
});

describe("setUserRole", () => {
  it("требует администратора", async () => {
    state.actor = null;

    const result = await setUserRole("USER0001", "operator");

    expect(result).toEqual({ ok: false, message: "Недостаточно прав." });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("запрещает администратору понизить самого себя", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: "ADMIN001", role: "admin" });

    const result = await setUserRole("ADMIN001", "estimator");

    expect(result).toEqual({
      ok: false,
      message: "Нельзя понизить собственную роль.",
    });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("меняет роль и обновляет открытые сессии", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: "USER0001", role: "estimator" });

    const result = await setUserRole("USER0001", "operator");

    expect(result).toEqual({ ok: true });
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "USER0001" },
      data: { role: "operator" },
    });
    expect(sessionStore.syncUserSessions).toHaveBeenCalledWith("USER0001", "operator");
  });

  it("отклоняет неизвестную роль", async () => {
    const result = await setUserRole("USER0001", "owner");

    expect(result.ok).toBe(false);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});

describe("setUserActive", () => {
  it("запрещает администратору отключить самого себя", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "ADMIN001",
      role: "admin",
      isActive: true,
    });

    const result = await setUserActive("ADMIN001", false);

    expect(result).toEqual({
      ok: false,
      message: "Нельзя отключить собственный доступ.",
    });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("запрещает отключить последнего активного администратора", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "ADMIN002",
      role: "admin",
      isActive: true,
    });
    prismaMock.user.count.mockResolvedValue(1);

    const result = await setUserActive("ADMIN002", false);

    expect(result).toEqual({
      ok: false,
      message: "Нельзя отключить последнего администратора.",
    });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("отключает сотрудника и закрывает его сессии", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "USER0001",
      role: "operator",
      isActive: true,
    });

    const result = await setUserActive("USER0001", false);

    expect(result).toEqual({ ok: true });
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "USER0001" },
      data: { isActive: false },
    });
    expect(sessionStore.deleteUserSessions).toHaveBeenCalledWith("USER0001");
  });
});
