/**
 * Публичный адрес приложения для внешних переходов. За обратным прокси
 * request.url = localhost:3000, поэтому сначала APP_ORIGIN, затем начало
 * B24_REDIRECT_URI и только потом адрес запроса (локальная разработка).
 */
let warnedMismatch = false;

function originOf(value: string | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;

  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function publicBaseUrl(request: { url: string }): string {
  const appOrigin = originOf(process.env.APP_ORIGIN);
  const redirectOrigin = originOf(process.env.B24_REDIRECT_URI);

  if (appOrigin && redirectOrigin && appOrigin !== redirectOrigin && !warnedMismatch) {
    warnedMismatch = true;
    console.warn(
      "APP_ORIGIN и B24_REDIRECT_URI указывают на разные сайты — используется APP_ORIGIN",
    );
  }

  return appOrigin ?? redirectOrigin ?? new URL(request.url).origin;
}
