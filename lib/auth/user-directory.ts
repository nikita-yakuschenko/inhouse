import prisma from "@/lib/db/prisma";
import { parseAppRole, type AppRole } from "@/lib/auth/roles";

/** Страница списка сотрудников — 20 человек. */
export const USERS_PAGE_SIZE = 20;

export type DirectoryUser = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  isActive: boolean;
  photoUrl: string | null;
  lastSeenAt: number | null;
};

export type UsersPage = {
  rows: DirectoryUser[];
  page: number;
  pages: number;
  total: number;
};

/** Поиск по имени и email на стороне базы, страница считается по URL. */
export async function listUsers({
  q,
  page: requestedPage,
}: {
  q?: string;
  page?: number;
} = {}): Promise<UsersPage> {
  const needle = (q ?? "").trim();
  const where = needle
    ? {
        OR: [
          { name: { contains: needle, mode: "insensitive" as const } },
          { email: { contains: needle, mode: "insensitive" as const } },
        ],
      }
    : {};

  const total = await prisma.user.count({ where });
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const current = Math.min(
    Math.max(Number.isFinite(requestedPage) ? Math.floor(requestedPage ?? 1) : 1, 1),
    pages,
  );

  const rows = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      photoUrl: true,
      lastSeenAt: true,
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    skip: (current - 1) * USERS_PAGE_SIZE,
    take: USERS_PAGE_SIZE,
  });

  return {
    rows: rows.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: parseAppRole(user.role),
      isActive: user.isActive,
      photoUrl: user.photoUrl,
      lastSeenAt: user.lastSeenAt?.getTime() ?? null,
    })),
    page: current,
    pages,
    total,
  };
}
