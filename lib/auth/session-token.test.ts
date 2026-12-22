import { beforeEach, describe, expect, it } from "vitest";

import {
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session-token";

const SECRET = "test-secret-0123456789abcdef0123456789";

beforeEach(() => {
  process.env.AUTH_SECRET = SECRET;
});

describe("signSessionToken / verifySessionToken", () => {
  it("принимает подписанный токен и возвращает userId и срок", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken({ userId: "USER0001", expiresAt: now + 60_000 }, now);

    expect(verifySessionToken(token, now)).toEqual({
      userId: "USER0001",
      expiresAt: now + 60_000,
    });
  });

  it("отклоняет истёкший токен", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken({ userId: "USER0001", expiresAt: now + 1_000 }, now);

    expect(verifySessionToken(token, now + 1_000)).toBeNull();
  });

  it("отклоняет подделку подписи", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken({ userId: "USER0001", expiresAt: now + 60_000 }, now);
    const [user, expires, signature] = token.split(".");
    const forgedSignature = `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;

    expect(verifySessionToken(`${user}.${expires}.${forgedSignature}`, now)).toBeNull();
  });

  it("отклоняет подмену userId при прежней подписи", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken({ userId: "USER0001", expiresAt: now + 60_000 }, now);
    const [, expires, signature] = token.split(".");

    expect(verifySessionToken(`USER0002.${expires}.${signature}`, now)).toBeNull();
  });

  it("отклоняет токен, подписанный другим ключом", () => {
    const now = 1_700_000_000_000;
    const token = signSessionToken({ userId: "USER0001", expiresAt: now + 60_000 }, now);
    process.env.AUTH_SECRET = "another-secret-0123456789abcdef01234567";

    expect(verifySessionToken(token, now)).toBeNull();
  });

  it("отклоняет пустой и мусорный токен", () => {
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("не-токен")).toBeNull();
  });

  it("требует AUTH_SECRET не короче 32 символов", () => {
    process.env.AUTH_SECRET = "short";

    expect(() => signSessionToken({ userId: "USER0001", expiresAt: Date.now() })).toThrow();
  });
});
