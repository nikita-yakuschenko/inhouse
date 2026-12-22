import { describe, expect, it } from "vitest";

import {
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

    const token = await exchangeCodeForToken(config, "code-1", impl);
    const calledUrl = new URL(urls[0]);

    expect(token).toEqual({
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
});

describe("fetchProfile", () => {
  it("читает ID, EMAIL, NAME, LAST_NAME и ACTIVE из user.current", async () => {
    const { impl, urls } = mockFetch({
      result: {
        ID: "17",
        ACTIVE: true,
        NAME: "Иван",
        LAST_NAME: "Иванов",
        EMAIL: "ivanov@example.com",
      },
    });

    const profile = await fetchProfile(
      { accessToken: "token-123", clientEndpoint: "https://example.bitrix24.ru/rest/" },
      impl,
    );

    expect(profile).toEqual({
      id: 17,
      email: "ivanov@example.com",
      name: "Иван",
      lastName: "Иванов",
      active: true,
    });
    expect(urls[0]).toBe("https://example.bitrix24.ru/rest/user.current");
  });

  it("считает сотрудника неактивным при ACTIVE = false", async () => {
    const { impl } = mockFetch({ result: { ID: "17", ACTIVE: false, EMAIL: "a@b.c" } });

    const profile = await fetchProfile(
      { accessToken: "t", clientEndpoint: "https://example.bitrix24.ru/rest/" },
      impl,
    );

    expect(profile.active).toBe(false);
  });
});
