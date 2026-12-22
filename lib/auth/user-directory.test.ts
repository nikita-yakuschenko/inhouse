import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/db/prisma", () => ({ default: prismaMock }));

const { listUsers, USERS_PAGE_SIZE } = await import("@/lib/auth/user-directory");

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.user.count.mockResolvedValue(0);
  prismaMock.user.findMany.mockResolvedValue([]);
});

describe("listUsers", () => {
  it("берёт 20 сотрудников на страницу и считает страницы", async () => {
    prismaMock.user.count.mockResolvedValue(45);
    prismaMock.user.findMany.mockResolvedValue([
      {
        id: "USER0001",
        name: "Иван Иванов",
        email: "ivanov@example.com",
        role: "operator",
        isActive: true,
        photoUrl: null,
        lastSeenAt: new Date(1_700_000_000_000),
      },
    ]);

    const result = await listUsers({ page: 2 });

    expect(USERS_PAGE_SIZE).toBe(20);
    expect(result).toMatchObject({ page: 2, pages: 3, total: 45 });
    expect(result.rows[0]).toMatchObject({ role: "operator", lastSeenAt: 1_700_000_000_000 });
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 20 }),
    );
  });

  it("ищет по имени и email на стороне базы", async () => {
    prismaMock.user.count.mockResolvedValue(0);
    prismaMock.user.findMany.mockResolvedValue([]);

    await listUsers({ q: "  иван ", page: 1 });

    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { name: { contains: "иван", mode: "insensitive" } },
            { email: { contains: "иван", mode: "insensitive" } },
          ],
        },
        skip: 0,
      }),
    );
  });

  it("не пускает страницу за пределы списка", async () => {
    prismaMock.user.count.mockResolvedValue(5);

    const result = await listUsers({ page: 99 });

    expect(result.page).toBe(1);
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0 }),
    );
  });
});
