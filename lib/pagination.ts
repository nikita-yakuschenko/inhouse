/** Страница списка из URL: номер в границах и skip для запроса. */
export function paginationWindow(
  total: number,
  requestedPage: number | undefined,
  pageSize: number,
) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(
    Math.max(Number.isFinite(requestedPage) ? Math.floor(requestedPage ?? 1) : 1, 1),
    pages,
  );

  return { page, pages, skip: (page - 1) * pageSize };
}
