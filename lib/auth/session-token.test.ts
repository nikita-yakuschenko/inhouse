import { beforeEach, describe, expect, it } from "vitest";

import {
  hashSessionToken,
  newSessionToken,
  readSessionToken,
  signSessionValue,
} from "@/lib/auth/session-token";

const SECRET = "test-secret-0123456789abcdef0123456789";

beforeEach(() => {
  process.env.AUTH_SECRET = SECRET;
});

describe("session-token", () => {
  it("выдаёт 64-символьный идентификатор", () => {
    expect(newSessionToken()).toMatch(/^[0-9a-f]{64}$/);
    expect(newSessionToken()).not.toBe(newSessionToken());
  });

  it("хранит в базе только sha256 от идентификатора", () => {
    const token = newSessionToken();

    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(token);
  });

  it("принимает подписанное значение и возвращает идентификатор", () => {
    const token = newSessionToken();

    expect(readSessionToken(signSessionValue(token))).toBe(token);
  });

  it("отклоняет подделку подписи", () => {
    const token = newSessionToken();
    const [raw, signature] = signSessionValue(token).split(".");
    const forged = `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;

    expect(readSessionToken(`${raw}.${forged}`)).toBeNull();
  });

  it("отклоняет подмену идентификатора при прежней подписи", () => {
    const token = newSessionToken();
    const signature = signSessionValue(token).split(".")[1];

    expect(readSessionToken(`${newSessionToken()}.${signature}`)).toBeNull();
  });

  it("отклоняет подпись, сделанную другим ключом", () => {
    const value = signSessionValue(newSessionToken());
    process.env.AUTH_SECRET = "another-secret-0123456789abcdef01234567";

    expect(readSessionToken(value)).toBeNull();
  });

  it("отклоняет пустое и мусорное значение", () => {
    expect(readSessionToken(undefined)).toBeNull();
    expect(readSessionToken("")).toBeNull();
    expect(readSessionToken("не-токен")).toBeNull();
    expect(readSessionToken(`${newSessionToken()}..`)).toBeNull();
    expect(readSessionToken(`short.${signSessionValue(newSessionToken()).split(".")[1]}`)).toBeNull();
  });

  it("требует AUTH_SECRET не короче 32 символов", () => {
    process.env.AUTH_SECRET = "short";

    expect(() => signSessionValue(newSessionToken())).toThrow();
  });
});
