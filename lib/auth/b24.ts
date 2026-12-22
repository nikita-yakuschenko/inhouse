import { publicBaseUrl } from "@/lib/auth/public-url";

/**
 * OAuth Битрикс24 (полный протокол, локальное приложение).
 * Документация: https://apidocs.bitrix24.ru/settings/oauth/index.html
 * - авторизация: <портал>/oauth/authorize/
 * - обмен кода на токен: https://oauth.bitrix24.tech/oauth/token/ (только туда уходит client_secret)
 * - профиль сотрудника: <client_endpoint>user.current
 * - признак администратора: поле ADMIN из user.current, иначе метод user.admin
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
  login: string;
  name: string;
  lastName: string;
  active: boolean;
  isAdmin: boolean;
  photoUrl: string | null;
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
export function resolveRedirectUri(request: { url: string }): string {
  return process.env.B24_REDIRECT_URI || `${publicBaseUrl(request)}/api/auth/b24/callback`;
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

  // Токен уходит только на портал из B24_PORTAL_URL: чужой client_endpoint — отказ.
  let endpoint: URL;
  try {
    endpoint = new URL(body.client_endpoint);
  } catch {
    throw new Error("Сервер авторизации вернул некорректный client_endpoint");
  }

  if (endpoint.origin !== new URL(config.portalUrl).origin) {
    throw new Error("client_endpoint не совпадает с адресом портала");
  }

  return { accessToken: body.access_token, clientEndpoint: body.client_endpoint };
}

/**
 * PERSONAL_PHOTO приходит относительным путём или готовым адресом CDN.
 * Для относительного собираем абсолютный адрес от домена портала.
 */
export function bitrixPhotoUrl(value: unknown, portalOrigin: string): string | null {
  const raw =
    typeof value === "string"
      ? value.trim()
      : value && typeof value === "object" && "url" in value
        ? String((value as { url?: unknown }).url ?? "").trim()
        : "";

  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  try {
    return new URL(raw.startsWith("/") ? raw : `/${raw}`, portalOrigin).toString();
  } catch {
    return null;
  }
}

function readFlag(value: unknown): boolean | null {
  if (value === true || value === "Y" || value === 1 || value === "1") return true;
  if (value === false || value === "N" || value === 0 || value === "0") return false;
  return null;
}

async function restCall(
  endpoint: string,
  method: string,
  accessToken: string,
  fetchImpl: FetchLike,
): Promise<unknown> {
  const response = await fetchImpl(`${endpoint.replace(/\/?$/, "/")}${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ auth: accessToken }),
    cache: "no-store",
  });

  if (!response.ok) return null;
  const body = (await response.json().catch(() => null)) as { result?: unknown } | null;
  return body?.result ?? null;
}

/** Официальный способ: user.admin. Ошибка скоупа деградирует до «не администратор». */
async function fetchIsAdmin(token: B24Token, fetchImpl: FetchLike): Promise<boolean> {
  try {
    return (await restCall(token.clientEndpoint, "user.admin", token.accessToken, fetchImpl)) === true;
  } catch (error) {
    console.warn("b24.user.admin", { reason: error instanceof Error ? error.name : "unknown" });
    return false;
  }
}

export async function fetchProfile(
  token: B24Token,
  fetchImpl: FetchLike = fetch,
): Promise<B24Profile> {
  const result = (await restCall(
    token.clientEndpoint,
    "user.current",
    token.accessToken,
    fetchImpl,
  )) as Record<string, unknown> | null;

  const id = Number(result?.ID);
  if (!result || !Number.isFinite(id)) {
    throw new Error("Не удалось получить профиль сотрудника");
  }

  const adminFlag = readFlag(result.ADMIN);
  const isAdmin = adminFlag ?? (await fetchIsAdmin(token, fetchImpl));

  return {
    id,
    email: String(result.EMAIL ?? "").trim(),
    login: String(result.LOGIN ?? "").trim(),
    name: String(result.NAME ?? "").trim(),
    lastName: String(result.LAST_NAME ?? "").trim(),
    active: result.ACTIVE === true || result.ACTIVE === "Y",
    isAdmin,
    photoUrl: bitrixPhotoUrl(result.PERSONAL_PHOTO, new URL(token.clientEndpoint).origin),
  };
}
