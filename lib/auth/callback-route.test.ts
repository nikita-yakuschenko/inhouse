import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exchangeCodeForToken: vi.fn(),
  fetchProfile: vi.fn(),
  resolveB24User: vi.fn(),
  buildSessionCookie: vi.fn(),
}));

vi.mock("@/lib/auth/b24", () => ({
  exchangeCodeForToken: mocks.exchangeCodeForToken,
  fetchProfile: mocks.fetchProfile,
  readB24Config: () => ({ portalUrl: "https://example.bitrix24.ru" }),
  STATE_COOKIE_NAME: "b24_oauth_state",
}));

vi.mock("@/lib/auth/b24-users", () => ({ resolveB24User: mocks.resolveB24User }));

vi.mock("@/lib/auth/session", () => ({
  buildSessionCookie: mocks.buildSessionCookie,
  isSecureRequest: () => false,
}));

const { GET } = await import("@/app/api/auth/b24/callback/route");

const originalAppOrigin = process.env.APP_ORIGIN;
const originalRedirectUri = process.env.B24_REDIRECT_URI;

function request(path = "/api/auth/b24/callback?code=code-1&state=st") {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: { cookie: "b24_oauth_state=st" },
  });
}

function location(response: Response) {
  return response.headers.get("location");
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.APP_ORIGIN = "https://smartcut.local01";
  delete process.env.B24_REDIRECT_URI;

  mocks.resolveB24User.mockResolvedValue({
    ok: true,
    isNew: true,
    user: {
      id: "USER0001",
      organizationId: "ORG00001",
      name: "Иван Иванов",
      email: "ivanov@example.com",
      role: "estimator",
      photoUrl: null,
    },
  });
  mocks.buildSessionCookie.mockResolvedValue({
    name: "smartcut_session",
    value: "cookie-value",
    options: { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 60 },
  });
});

afterEach(() => {
  if (originalAppOrigin === undefined) delete process.env.APP_ORIGIN;
  else process.env.APP_ORIGIN = originalAppOrigin;

  if (originalRedirectUri === undefined) delete process.env.B24_REDIRECT_URI;
  else process.env.B24_REDIRECT_URI = originalRedirectUri;
});

describe("callback: адрес возврата в браузер", () => {
  it("после входа уводит на публичный адрес, а не на localhost", async () => {
    const response = await GET(request());

    expect(location(response)).toBe("https://smartcut.local01/");
  });

  it("в ветке ошибки уводит на публичный /login с причиной", async () => {
    mocks.resolveB24User.mockResolvedValue({ ok: false, reason: "disabled" });

    const response = await GET(request());

    expect(location(response)).toBe("https://smartcut.local01/login?error=disabled");
  });

  it("без APP_ORIGIN берёт адрес из B24_REDIRECT_URI", async () => {
    delete process.env.APP_ORIGIN;
    process.env.B24_REDIRECT_URI = "https://smartcut.local01/api/auth/b24/callback";

    const response = await GET(request());

    expect(location(response)).toBe("https://smartcut.local01/");
  });

  it("без настроек остаётся на адресе запроса", async () => {
    delete process.env.APP_ORIGIN;

    const response = await GET(request());

    expect(location(response)).toBe("http://localhost:3000/");
  });
});
