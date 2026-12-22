import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Cookie сессии: "<случайный идентификатор>.<подпись HMAC-SHA256>".
 * В базе лежит только sha256 от идентификатора, поэтому украденная база
 * не даёт готовых cookie. Модуль без Prisma и next/* — его можно звать из proxy.
 */
export const SESSION_COOKIE_NAME = "smartcut_session";

/** Срок жизни сессии — 7 дней. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const SECRET_MIN_LENGTH = 32;
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

function readSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < SECRET_MIN_LENGTH) {
    throw new Error(`AUTH_SECRET не задан или короче ${SECRET_MIN_LENGTH} символов`);
  }

  return secret;
}

export function newSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sign(token: string): Buffer {
  return createHmac("sha256", readSecret()).update(token).digest();
}

export function signSessionValue(token: string): string {
  return `${token}.${sign(token).toString("base64url")}`;
}

/** Идентификатор из cookie или null, если cookie подделана, чужая или отсутствует. */
export function readSessionToken(value: string | undefined): string | null {
  if (!value) return null;

  const [token, signature, extra] = value.split(".");
  if (extra !== undefined || !token || !signature || !TOKEN_PATTERN.test(token)) return null;

  let expected: Buffer;
  try {
    expected = sign(token);
  } catch {
    // Без AUTH_SECRET сессии недействительны: вход заново после настройки.
    return null;
  }

  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length) return null;
  if (!timingSafeEqual(received, expected)) return null;

  return token;
}
