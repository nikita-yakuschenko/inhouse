import { describe, expect, it } from "vitest";

import {
  bitrixPhotoUrl,
  buildAuthorizeUrl,
  exchangeCodeForToken,
  fetchProfile,
  type B24Config,
} from "@/lib/auth/b24";

const config: B24Config = {
  portalUrl: "https://example.bitrix24.ru",
  clientId: "app.1234",
  clientSecret: "secret",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Мок fetch без сети: запоминает адреса и отвечает заданным телом. */
function mockFetch(body: unknown, status = 200) {
  const urls: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return jsonResponse(body, status);
  }) as typeof fetch;

  return { impl, urls };
}

/** Ответы по очереди: user.current, затем user.admin и т.д. */
function mockSequence(bodies: unknown[]) {
  const urls: string[] = [];
  let index = 0;
  const impl = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    const body = bodies[Math.min(index, bodies.length - 1)];
    index += 1;
    return jsonResponse(body);
  }) as typeof fetch;

  return { impl, urls };
}

const token = { accessToken: "token-123", clientEndpoint: "https://example.bitrix24.ru/rest/" };

describe("buildAuthorizeUrl", () => {
  it("собирает адрес авторизации портала с client_id, response_type и redirect_uri", () => {
    const url = new URL(buildAuthorizeUrl(config, "https://app.local/api/auth/b24/callback", "st"));

    expect(`${url.origin}${url.pathname}`).toBe("https://example.bitrix24.ru/oauth/authorize/");
    expect(url.searchParams.get("client_id")).toBe("app.1234");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.local/api/auth/b24/callback");
    expect(url.searchParams.get("state")).toBe("st");
  });
});

describe("exchangeCodeForToken", () => {
  it("обменивает код на токен и забирает client_endpoint", async () => {
    const { impl, urls } = mockFetch({
      access_token: "token-123",
      client_endpoint: "https://example.bitrix24.ru/rest/",
      refresh_token: "refresh",
      expires_in: 3600,
    });

    const result = await exchangeCodeForToken(config, "code-1", impl);
    const calledUrl = new URL(urls[0]);

    expect(result).toEqual({
      accessToken: "token-123",
      clientEndpoint: "https://example.bitrix24.ru/rest/",
    });
    expect(`${calledUrl.origin}${calledUrl.pathname}`).toBe(
      "https://oauth.bitrix24.tech/oauth/token/",
    );
    expect(calledUrl.searchParams.get("grant_type")).toBe("authorization_code");
    expect(calledUrl.searchParams.get("code")).toBe("code-1");
    expect(calledUrl.searchParams.get("client_secret")).toBe("secret");
  });

  it("падает понятной ошибкой при отказе сервера авторизации", async () => {
    const { impl } = mockFetch(
      { error: "PAYMENT_REQUIRED", error_description: "Payment required" },
      400,
    );

    await expect(exchangeCodeForToken(config, "code-1", impl)).rejects.toThrow("Payment required");
  });

  it("не принимает client_endpoint чужого портала", async () => {
    const { impl } = mockFetch({
      access_token: "token-123",
      client_endpoint: "https://evil.example/rest/",
    });

    await expect(exchangeCodeForToken(config, "code-1", impl)).rejects.toThrow(
      "client_endpoint",
    );
  });
});

describe("fetchProfile", () => {
  it("читает профиль, признак администратора и абсолютный адрес фото", async () => {
    const { impl, urls } = mockFetch({
      result: {
        ID: "17",
        ACTIVE: true,
        NAME: "Иван",
        LAST_NAME: "Иванов",
        EMAIL: "ivanov@example.com",
        LOGIN: "ivanov",
        ADMIN: "Y",
        PERSONAL_PHOTO: "/upload/main/17/photo.jpg",
      },
    });

    const profile = await fetchProfile(token, impl);

    expect(profile).toEqual({
      id: 17,
      email: "ivanov@example.com",
      login: "ivanov",
      name: "Иван",
      lastName: "Иванов",
      active: true,
      isAdmin: true,
      photoUrl: "https://example.bitrix24.ru/upload/main/17/photo.jpg",
    });
    expect(urls).toEqual(["https://example.bitrix24.ru/rest/user.current"]);
  });

  it("берёт признак администратора из user.admin, если ADMIN не пришёл", async () => {
    const { impl, urls } = mockSequence([
      { result: { ID: "17", ACTIVE: true, EMAIL: "a@b.c" } },
      { result: true },
    ]);

    const profile = await fetchProfile(token, impl);

    expect(profile.isAdmin).toBe(true);
    expect(urls[1]).toBe("https://example.bitrix24.ru/rest/user.admin");
  });

  it("считает ADMIN = N окончательным ответом и не зовёт user.admin", async () => {
    const { impl, urls } = mockFetch({ result: { ID: "17", ACTIVE: true, ADMIN: "N" } });

    const profile = await fetchProfile(token, impl);

    expect(profile.isAdmin).toBe(false);
    expect(urls).toHaveLength(1);
  });

  it("считает сотрудника неактивным при ACTIVE = false", async () => {
    const { impl } = mockFetch({ result: { ID: "17", ACTIVE: false, EMAIL: "a@b.c" } });

    const profile = await fetchProfile(token, impl);

    expect(profile.active).toBe(false);
  });
});

describe("bitrixPhotoUrl", () => {
  it("оставляет готовый адрес и собирает абсолютный из относительного", () => {
    expect(bitrixPhotoUrl("https://cdn.example/photo.jpg", "https://example.bitrix24.ru")).toBe(
      "https://cdn.example/photo.jpg",
    );
    expect(bitrixPhotoUrl("upload/photo.jpg", "https://example.bitrix24.ru")).toBe(
      "https://example.bitrix24.ru/upload/photo.jpg",
    );
    expect(bitrixPhotoUrl("", "https://example.bitrix24.ru")).toBeNull();
    expect(bitrixPhotoUrl(undefined, "https://example.bitrix24.ru")).toBeNull();
  });
});
