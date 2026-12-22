import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import prisma from "@/lib/db/prisma";
import {
  DEFAULT_APP_ROLE,
  isAppRole,
  ROLE_COOKIE_NAME,
  type AppRole,
} from "@/lib/auth/roles";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session-token";

export type SessionUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: AppRole;
};

/**
 * Cookie сессии и cookie для вида интерфейса (app_role) из роли в базе.
 * secure включается только для HTTPS, чтобы работал локальный http.
 * Ставятся на объект ответа, поэтому работают в route handler напрямую.
 */
export function buildSessionCookies(user: SessionUser, secure: boolean) {
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };

  return [
    {
      name: SESSION_COOKIE_NAME,
      value: signSessionToken({ userId: user.id, expiresAt }),
      options,
    },
    { name: ROLE_COOKIE_NAME, value: user.role, options },
  ];
}

/** Secure для cookie включаем только при HTTPS, чтобы локальный http продолжал работать. */
export function isSecureRequest(request: { url: string; headers: Headers }): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return forwarded === "https";

  return new URL(request.url).protocol === "https:";
}

/** Единственная точка проверки сессии на сервере: подпись, срок и активность записи. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const payload = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      organizationId: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    organizationId: user.organizationId,
    name: user.name,
    email: user.email,
    role: isAppRole(user.role) ? user.role : DEFAULT_APP_ROLE,
  };
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function getAppRole(): Promise<AppRole> {
  return (await getSessionUser())?.role ?? DEFAULT_APP_ROLE;
}

export async function requireAppRole(expected: AppRole): Promise<AppRole> {
  const role = (await requireSessionUser()).role;

  if (role !== expected) {
    redirect(expected === "operator" ? "/operator" : "/");
  }

  return role;
}
