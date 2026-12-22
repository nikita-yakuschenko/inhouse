/** Общее форматирование даты расчёта для списков истории (плита и погонаж). */
export function formatCutPlanCreatedAt(isoDate: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Moscow",
  }).format(new Date(isoDate));
}
