import prisma from "@/lib/db/prisma";
import type { B24Profile } from "@/lib/auth/b24";
import { isAppRole, type AppRole } from "@/lib/auth/roles";
import { generateEntityId } from "@/lib/id";

export type ResolvedUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: AppRole;
};

export type ResolveResult =
  | { ok: true; user: ResolvedUser }
  | { ok: false; reason: "inactive" | "no_email" | "no_organization" };

/**
 * Ищет сотрудника по bitrixUserId, затем по email; если такого нет —
 * создаёт в организации по умолчанию (первая Organization) с ролью estimator.
 */
export async function resolveB24User(profile: B24Profile): Promise<ResolveResult> {
  if (!profile.active) return { ok: false, reason: "inactive" };
  if (!profile.email) return { ok: false, reason: "no_email" };

  const displayName = [profile.name, profile.lastName].filter(Boolean).join(" ") || profile.email;

  let user = await prisma.user.findUnique({
    where: { bitrixUserId: profile.id },
    select: { id: true, organizationId: true, name: true, email: true, role: true, isActive: true },
  });

  if (!user) {
    const byEmail = await prisma.user.findFirst({
      where: { email: { equals: profile.email, mode: "insensitive" } },
      select: { id: true, organizationId: true, name: true, email: true, role: true, isActive: true },
    });

    if (byEmail) {
      // Привязываем портал к существующей записи, email остаётся основным ключом.
      user = await prisma.user.update({
        where: { id: byEmail.id },
        data: { bitrixUserId: profile.id, ...(byEmail.name ? {} : { name: displayName }) },
        select: { id: true, organizationId: true, name: true, email: true, role: true, isActive: true },
      });
    }
  }

  if (!user) {
    const organization = await prisma.organization.findFirst({
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });

    if (!organization) return { ok: false, reason: "no_organization" };

    user = await prisma.user.create({
      data: {
        id: generateEntityId(),
        organizationId: organization.id,
        name: displayName,
        email: profile.email.toLowerCase(),
        bitrixUserId: profile.id,
        role: "estimator",
        isActive: true,
      },
      select: { id: true, organizationId: true, name: true, email: true, role: true, isActive: true },
    });
  }

  if (!user.isActive) return { ok: false, reason: "inactive" };

  return {
    ok: true,
    user: {
      id: user.id,
      organizationId: user.organizationId,
      name: user.name,
      email: user.email,
      role: isAppRole(user.role) ? user.role : "estimator",
    },
  };
}
