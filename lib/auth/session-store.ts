import prisma from "@/lib/db/prisma";
import { parseAppRole, type AppRole } from "@/lib/auth/roles";
import {
  hashSessionToken,
  newSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session-token";

/** Продлеваем сессию не чаще раза в час, чтобы не писать в базу на каждый запрос. */
export const SESSION_RENEW_AFTER_MS = 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: AppRole;
  photoUrl: string | null;
};

export type SessionMeta = {
  userAgent?: string | null;
  ip?: string | null;
};

const userSelect = {
  id: true,
  organizationId: true,
  name: true,
  email: true,
  role: true,
  photoUrl: true,
  isActive: true,
} as const;

function toSessionUser(user: {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: string;
  photoUrl: string | null;
}): SessionUser {
  return {
    id: user.id,
    organizationId: user.organizationId,
    name: user.name,
    email: user.email,
    role: parseAppRole(user.role),
    photoUrl: user.photoUrl,
  };
}

/** Чистит просроченные сессии и заводит новую; возвращает идентификатор для cookie. */
export async function createSessionRecord(
  user: SessionUser,
  meta: SessionMeta = {},
  now: Date = new Date(),
): Promise<string> {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.deleteMany({ where: { expiresAt: { lte: now } } });
  await prisma.session.create({
    data: {
      id: hashSessionToken(token),
      userId: user.id,
      role: user.role,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
      expiresAt,
      lastUsedAt: now,
    },
  });

  return token;
}

/**
 * Проверка сессии по базе: запись есть, не истекла, сотрудник активен.
 * Роль берётся из User, поэтому смена роли действует сразу.
 */
export async function readSession(
  token: string,
  now: Date = new Date(),
): Promise<{ sessionId: string; user: SessionUser } | null> {
  const session = await prisma.session.findUnique({
    where: { id: hashSessionToken(token) },
    include: { user: { select: userSelect } },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= now.getTime()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  if (!session.user.isActive) return null;

  if (now.getTime() - session.lastUsedAt.getTime() >= SESSION_RENEW_AFTER_MS) {
    await prisma.session.update({
      where: { id: session.id },
      data: {
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000),
      },
    });
  }

  return { sessionId: session.id, user: toSessionUser(session.user) };
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { id: hashSessionToken(token) } });
}

/** Выключение сотрудника и смена роли должны действовать в открытых сессиях сразу. */
export async function syncUserSessions(userId: string, role: AppRole): Promise<void> {
  await prisma.session.updateMany({ where: { userId }, data: { role } });
}

export async function deleteUserSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
