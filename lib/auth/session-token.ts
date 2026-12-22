import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Подписанный токен сессии: "<userId>.<expiresAtMs>.<hmac>".
 * Только node:crypto, без внешних библиотек — модуль безопасно импортировать
 * и в route handlers, и в proxy.
 */
export const SESSION_COOKIE_NAME = "smartcut_session";

/** Срок жизни сессии — 7 дней. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const SECRET_MIN_LENGTH = 32;

export type SessionPayload = {
  userId: string;
  expiresAt: number;
};

function readSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < SECRET_MIN_LENGTH) {
    throw new Error(
      `AUTH_SECRET не задан или короче ${SECRET_MIN_LENGTH} символов`,
    );
  }

  return secret;
}

function sign(payload: string): Buffer {
  return createHmac("sha256", readSecret()).update(payload).digest();
}

export function signSessionToken(
  payload: SessionPayload,
  now: number = Date.now(),
): string {
  const expiresAt = payload.expiresAt || now + SESSION_MAX_AGE_SECONDS * 1000;
  const body = `${payload.userId}.${expiresAt}`;
  const signature = sign(body).toString("base64url");

  return `${body}.${signature}`;
}

/** Возвращает данные сессии или null, если токен подделан или просрочен. */
export function verifySessionToken(
  token: string | undefined,
  now: number = Date.now(),
): SessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [userId, expiresAtRaw, signature] = parts;
  if (!userId || !expiresAtRaw || !signature) return null;

  const expected = sign(`${userId}.${expiresAtRaw}`);
  const received = Buffer.from(signature, "base64url");

  if (received.length !== expected.length) return null;
  if (!timingSafeEqual(received, expected)) return null;

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return null;

  return { userId, expiresAt };
}
