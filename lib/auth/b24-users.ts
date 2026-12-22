import prisma from "@/lib/db/prisma";
import type { B24Profile } from "@/lib/auth/b24";
import { parseAppRole, resolvePortalRole } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session-store";
import { generateEntityId } from "@/lib/id";

export type ResolveResult =
  | { ok: true; user: SessionUser; isNew: boolean }
  | { ok: false; reason: "portal_inactive" | "disabled" | "no_email" | "no_organization" };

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

/**
 * Ищет сотрудника по bitrixUserId, затем по email; иначе создаёт в организации
 * по умолчанию. Роль при каждом входе сверяется с признаком администратора портала,
 * фото обновляется, но не затирается пустым значением.
 */
export async function resolveB24User(profile: B24Profile): Promise<ResolveResult> {
  if (!profile.active) return { ok: false, reason: "portal_inactive" };
  if (!profile.email) return { ok: false, reason: "no_email" };

  const displayName =
    [profile.name, profile.lastName].filter(Boolean).join(" ") ||
    profile.login ||
    profile.email;

  let user =
    (await prisma.user.findUnique({
      where: { bitrixUserId: profile.id },
      select: userSelect,
    })) ??
    (await prisma.user.findFirst({
      where: { email: { equals: profile.email, mode: "insensitive" } },
      select: userSelect,
    }));

  // Локальная блокировка важнее портала: администратор Smartcut закрыл доступ.
  if (user && !user.isActive) return { ok: false, reason: "disabled" };

  const role = resolvePortalRole(user?.role, profile.isAdmin);

  if (!user) {
    const organization = await prisma.organization.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (!organization) return { ok: false, reason: "no_organization" };

    user = await prisma.user.create({
      data: {
        id: generateEntityId(),
        organizationId: organization.id,
        name: displayName,
        email: profile.email.toLowerCase(),
        bitrixUserId: profile.id,
        role,
        photoUrl: profile.photoUrl,
        isActive: true,
        lastSeenAt: new Date(),
      },
      select: userSelect,
    });

    return { ok: true, user: toSessionUser(user), isNew: true };
  }

  user = await prisma.user.update({
    where: { id: user.id },
    data: {
      bitrixUserId: profile.id,
      name: displayName,
      email: profile.email.toLowerCase(),
      role,
      ...(profile.photoUrl ? { photoUrl: profile.photoUrl } : {}),
      lastSeenAt: new Date(),
    },
    select: userSelect,
  });

  return { ok: true, user: toSessionUser(user), isNew: false };
}
