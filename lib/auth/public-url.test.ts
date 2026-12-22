import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const originalAppOrigin = process.env.APP_ORIGIN;
const originalRedirectUri = process.env.B24_REDIRECT_URI;

/** Свежий модуль на тест: предупреждение о разных сайтах пишется один раз на процесс. */
async function load() {
  vi.resetModules();
  return (await import("@/lib/auth/public-url")).publicBaseUrl;
}

function request(url: string) {
  return { url };
}

beforeEach(() => {
  delete process.env.APP_ORIGIN;
  delete process.env.B24_REDIRECT_URI;
});

afterEach(() => {
  if (originalAppOrigin === undefined) delete process.env.APP_ORIGIN;
  else process.env.APP_ORIGIN = originalAppOrigin;

  if (originalRedirectUri === undefined) delete process.env.B24_REDIRECT_URI;
  else process.env.B24_REDIRECT_URI = originalRedirectUri;
});

describe("publicBaseUrl", () => {
  it("берёт APP_ORIGIN, а не localhost из запроса", async () => {
    process.env.APP_ORIGIN = "https://smartcut.local01";
    process.env.B24_REDIRECT_URI = "https://smartcut.local01/api/auth/b24/callback";
    const publicBaseUrl = await load();

    expect(publicBaseUrl(request("http://localhost:3000/api/auth/b24/callback"))).toBe(
      "https://smartcut.local01",
    );
  });

  it("без APP_ORIGIN берёт начало B24_REDIRECT_URI", async () => {
    process.env.B24_REDIRECT_URI = "https://smartcut.local01/api/auth/b24/callback";
    const publicBaseUrl = await load();

    expect(publicBaseUrl(request("http://localhost:3000/api/auth/b24/callback"))).toBe(
      "https://smartcut.local01",
    );
  });

  it("без настроек берёт адрес запроса для локальной разработки", async () => {
    const publicBaseUrl = await load();

    expect(publicBaseUrl(request("http://localhost:3000/api/auth/b24/callback"))).toBe(
      "http://localhost:3000",
    );
  });

  it("предупреждает о разных сайтах, но работает по APP_ORIGIN", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.APP_ORIGIN = "https://smartcut.local01";
    process.env.B24_REDIRECT_URI = "https://other.example/api/auth/b24/callback";
    const publicBaseUrl = await load();

    expect(publicBaseUrl(request("http://localhost:3000/"))).toBe("https://smartcut.local01");
    expect(warn).toHaveBeenCalledWith(
      "APP_ORIGIN и B24_REDIRECT_URI указывают на разные сайты — используется APP_ORIGIN",
    );
    warn.mockRestore();
  });
});
