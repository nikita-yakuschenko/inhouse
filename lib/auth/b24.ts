/**
 * OAuth Битрикс24 (полный протокол, локальное приложение).
 * Документация: https://apidocs.bitrix24.ru/settings/oauth/index.html
 * - авторизация: <портал>/oauth/authorize/
 * - обмен кода на токен: https://oauth.bitrix24.tech/oauth/token/ (только туда уходит client_secret)
 * - профиль сотрудника: <client_endpoint>user.current
 */
const TOKEN_URL = "https://oauth.bitrix24.tech/oauth/token/";

export type B24Config = {
  portalUrl: string;
  clientId: string;
  clientSecret: string;
};

export type B24Token = {
  accessToken: string;
  clientEndpoint: string;
};

export type B24Profile = {
  id: number;
  email: string;
  name: string;
  lastName: string;
  active: boolean;
};

export type FetchLike = typeof fetch;

export function readB24Config(): B24Config {
  const portalUrl = process.env.B24_PORTAL_URL?.replace(/\/+$/, "");
  const clientId = process.env.B24_CLIENT_ID;
  const clientSecret = process.env.B24_CLIENT_SECRET;

  if (!portalUrl || !clientId || !clientSecret) {
    throw new Error("Не заданы B24_PORTAL_URL, B24_CLIENT_ID или B24_CLIENT_SECRET");
  }

  return { portalUrl, clientId, clientSecret };
}

/** Cookie с state для проверки, что callback пришёл из начатого входа. */
export const STATE_COOKIE_NAME = "b24_oauth_state";

/** redirect_uri задаётся в карточке приложения; B24_REDIRECT_URI переопределяет его при необходимости. */
export function resolveRedirectUri(requestUrl: string): string {
  return process.env.B24_REDIRECT_URI || new URL("/api/auth/b24/callback", requestUrl).toString();
}

export function buildAuthorizeUrl(
  config: B24Config,
  redirectUri: string,
  state: string,
): string {
  const url = new URL(`${config.portalUrl}/oauth/authorize/`);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeCodeForToken(
  config: B24Config,
  code: string,
  fetchImpl: FetchLike = fetch,
): Promise<B24Token> {
  const url = new URL(TOKEN_URL);
  url.searchParams.set("grant_type", "authorization_code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("client_secret", config.clientSecret);
  url.searchParams.set("code", code);

  const response = await fetchImpl(url, { method: "GET", cache: "no-store" });
  const body = (await response.json().catch(() => null)) as {
    access_token?: string;
    client_endpoint?: string;
    error?: string;
    error_description?: string;
  } | null;

  if (!response.ok || !body?.access_token || !body.client_endpoint) {
    throw new Error(body?.error_description || body?.error || "Не удалось обменять код на токен");
  }

  return { accessToken: body.access_token, clientEndpoint: body.client_endpoint };
}

export async function fetchProfile(
  token: B24Token,
  fetchImpl: FetchLike = fetch,
): Promise<B24Profile> {
  const response = await fetchImpl(`${token.clientEndpoint.replace(/\/?$/, "/")}user.current`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ auth: token.accessToken }),
    cache: "no-store",
  });

  const body = (await response.json().catch(() => null)) as {
    result?: Record<string, unknown>;
    error?: string;
    error_description?: string;
  } | null;

  const result = body?.result;
  const id = Number(result?.ID);

  if (!response.ok || !result || !Number.isFinite(id)) {
    throw new Error(body?.error_description || body?.error || "Не удалось получить профиль сотрудника");
  }

  return {
    id,
    email: String(result.EMAIL ?? "").trim(),
    name: String(result.NAME ?? "").trim(),
    lastName: String(result.LAST_NAME ?? "").trim(),
    active: result.ACTIVE === true || result.ACTIVE === "Y",
  };
}
