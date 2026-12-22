import { beforeEach, describe, expect, it, vi } from "vitest";

import type { B24Profile } from "@/lib/auth/b24";
import { resolvePortalRole } from "@/lib/auth/roles";

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  organization: {
    findFirst: vi.fn(),
  },
}));

vi.mock("@/lib/db/prisma", () => ({ default: prismaMock }));

const { resolveB24User } = await import("@/lib/auth/b24-users");

const profile: B24Profile = {
  id: 17,
  email: "ivanov@example.com",
  login: "ivanov",
  name: "Иван",
  lastName: "Иванов",
  active: true,
  isAdmin: false,
  photoUrl: "https://example.bitrix24.ru/upload/photo.jpg",
};

function existingUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "USER0001",
    organizationId: "ORG00001",
    name: "Иван Иванов",
    email: "ivanov@example.com",
    role: "estimator",
    photoUrl: "https://example.bitrix24.ru/old.jpg",
    isActive: true,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.user.update.mockImplementation(async ({ data }) => ({
    ...existingUser(),
    ...data,
  }));
});

describe("resolvePortalRole", () => {
  it("назначает администратора по признаку портала", () => {
    expect(resolvePortalRole("estimator", true)).toBe("admin");
    expect(resolvePortalRole("operator", true)).toBe("admin");
  });

  it("понижает администратора, потерявшего права в портале", () => {
    expect(resolvePortalRole("admin", false)).toBe("estimator");
  });

  it("не трогает локального сметчика и оператора", () => {
    expect(resolvePortalRole("estimator", false)).toBe("estimator");
    expect(resolvePortalRole("operator", false)).toBe("operator");
  });
});

describe("resolveB24User", () => {
  it("поднимает сотрудника до администратора при входе администратора портала", async () => {
    prismaMock.user.findUnique.mockResolvedValue(existingUser());

    const result = await resolveB24User({ ...profile, isAdmin: true });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.user.role).toBe("admin");
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: "admin" }) }),
    );
  });

  it("понижает администратора до сметчика, когда права в портале пропали", async () => {
    prismaMock.user.findUnique.mockResolvedValue(existingUser({ role: "admin" }));

    const result = await resolveB24User({ ...profile, isAdmin: false });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.user.role).toBe("estimator");
  });

  it("обновляет фото при входе", async () => {
    prismaMock.user.findUnique.mockResolvedValue(existingUser());

    await resolveB24User(profile);

    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          photoUrl: "https://example.bitrix24.ru/upload/photo.jpg",
          lastSeenAt: expect.any(Date),
        }),
      }),
    );
  });

  it("не затирает сохранённое фото пустым значением", async () => {
    prismaMock.user.findUnique.mockResolvedValue(existingUser());

    await resolveB24User({ ...profile, photoUrl: null });

    const data = prismaMock.user.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty("photoUrl");
  });

  it("не пускает отключённого сотрудника", async () => {
    prismaMock.user.findUnique.mockResolvedValue(existingUser({ isActive: false }));

    const result = await resolveB24User(profile);

    expect(result).toEqual({ ok: false, reason: "disabled" });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it("не пускает неактивного сотрудника портала", async () => {
    const result = await resolveB24User({ ...profile, active: false });

    expect(result).toEqual({ ok: false, reason: "portal_inactive" });
  });

  it("создаёт нового сотрудника сметчиком", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.findFirst.mockResolvedValue(null);
    prismaMock.organization.findFirst.mockResolvedValue({ id: "ORG00001" });
    prismaMock.user.create.mockImplementation(async ({ data }) => ({ ...existingUser(), ...data }));

    const result = await resolveB24User(profile);

    expect(result.ok).toBe(true);
    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ role: "estimator", email: "ivanov@example.com" }),
      }),
    );
  });
});
