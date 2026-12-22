"use server";

import { revalidatePath } from "next/cache";

import prisma from "@/lib/db/prisma";
import { getAdminUser } from "@/lib/auth/session";
import { deleteUserSessions, syncUserSessions } from "@/lib/auth/session-store";
import { isAppRole } from "@/lib/auth/roles";

export type UserActionResult = { ok: true } | { ok: false; message: string };

const NO_RIGHTS = "Недостаточно прав.";
const NOT_FOUND = "Сотрудник не найден.";

/** Смена роли действует сразу: права читаются из User при каждом запросе. */
export async function setUserRole(
  userId: string,
  role: string,
): Promise<UserActionResult> {
  const actor = await getAdminUser();
  if (!actor) return { ok: false, message: NO_RIGHTS };
  if (!isAppRole(role)) return { ok: false, message: "Неизвестная роль." };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!target) return { ok: false, message: NOT_FOUND };
  if (target.id === actor.id && role !== "admin") {
    return { ok: false, message: "Нельзя понизить собственную роль." };
  }
  if (target.role === role) return { ok: true };

  await prisma.user.update({ where: { id: userId }, data: { role } });
  await syncUserSessions(userId, role);
  revalidatePath("/settings/users");

  return { ok: true };
}

/** Отключение закрывает все открытые сессии сотрудника сразу. */
export async function setUserActive(
  userId: string,
  isActive: boolean,
): Promise<UserActionResult> {
  const actor = await getAdminUser();
  if (!actor) return { ok: false, message: NO_RIGHTS };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isActive: true },
  });
  if (!target) return { ok: false, message: NOT_FOUND };
  if (!isActive && target.id === actor.id) {
    return { ok: false, message: "Нельзя отключить собственный доступ." };
  }

  if (!isActive && target.role === "admin" && target.isActive) {
    const activeAdmins = await prisma.user.count({
      where: { role: "admin", isActive: true },
    });
    if (activeAdmins <= 1) {
      return { ok: false, message: "Нельзя отключить последнего администратора." };
    }
  }

  if (target.isActive === isActive) return { ok: true };

  await prisma.user.update({ where: { id: userId }, data: { isActive } });
  if (!isActive) await deleteUserSessions(userId);
  revalidatePath("/settings/users");

  return { ok: true };
}
