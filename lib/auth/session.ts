import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import type { AppRole } from "@/lib/auth/roles";
import {
  createSessionRecord,
  readSession,
  revokeSession,
  type SessionMeta,
  type SessionUser,
} from "@/lib/auth/session-store";
import {
  readSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionValue,
} from "@/lib/auth/session-token";
import { publicBaseUrl } from "@/lib/auth/public-url";

export type { SessionUser };

export type SessionCookie = {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: "lax";
    path: "/";
    maxAge: number;
  };
};

/** Secure для cookie включаем только при HTTPS, чтобы локальный http продолжал работать. */
export function isSecureRequest(request: { url: string; headers: Headers }): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return forwarded === "https";

  return new URL(publicBaseUrl(request)).protocol === "https:";
}

/** Заводит запись сессии и отдаёт cookie для установки на ответ. */
export async function buildSessionCookie(
  user: SessionUser,
  meta: SessionMeta,
  secure: boolean,
): Promise<SessionCookie> {
  const token = await createSessionRecord(user, meta);

  return {
    name: SESSION_COOKIE_NAME,
    value: signSessionValue(token),
    options: {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  };
}

/** Единственная точка проверки сессии: подпись cookie, запись в базе, активность сотрудника. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = readSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!token) return null;

  const active = await readSession(token);
  return active?.user ?? null;
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function getAppRole(): Promise<AppRole> {
  return (await requireSessionUser()).role;
}

/** Администратор проходит любую проверку: видит и сметчика, и оператора. */
export async function requireAppRole(expected: AppRole): Promise<AppRole> {
  const role = (await requireSessionUser()).role;

  if (role !== expected && role !== "admin") {
    redirect(expected === "operator" ? "/" : "/operator");
  }

  return role;
}

/** Страница только для администратора; остальным — 404, без подсказки о разделе. */
export async function requireAdminUser(): Promise<SessionUser> {
  const user = await requireSessionUser();

  if (user.role !== "admin") {
    notFound();
  }

  return user;
}

/** Для server actions: без redirect, чтобы вернуть понятную ошибку в интерфейс. */
export async function getAdminUser(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  return user?.role === "admin" ? user : null;
}

/** Выход: закрывает запись в базе, cookie удаляет вызывающий обработчик. */
export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = readSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (token) {
    await revokeSession(token);
  }
}
