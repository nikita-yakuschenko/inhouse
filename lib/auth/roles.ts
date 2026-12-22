export const APP_ROLES = ["estimator", "operator", "admin"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const DEFAULT_APP_ROLE: AppRole = "estimator";

export const ROLE_LABELS: Record<AppRole, string> = {
  estimator: "Сметчик",
  operator: "Оператор",
  admin: "Администратор",
};

export function isAppRole(value: string | undefined): value is AppRole {
  return value === "estimator" || value === "operator" || value === "admin";
}

export function parseAppRole(value: string | undefined): AppRole {
  return isAppRole(value) ? value : DEFAULT_APP_ROLE;
}

/**
 * Роль после входа через портал: админ Битрикс24 всегда администратор,
 * потерявший права администратора возвращается в сметчика.
 * Остальные локальные роли не трогаем.
 */
export function resolvePortalRole(
  currentRole: string | undefined,
  isPortalAdmin: boolean,
): AppRole {
  if (isPortalAdmin) return "admin";
  if (currentRole === "admin") return "estimator";
  return parseAppRole(currentRole);
}
