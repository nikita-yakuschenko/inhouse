import Link from "next/link";

import { Button } from "@/components/ui/button";

type PortalPaginationProps = {
  path: string;
  query?: Record<string, string | undefined>;
  page: number;
  pages: number;
};

/** Ссылки, чтобы страницы работали без JavaScript и сохраняли фильтр. */
export function PortalPagination({ path, query = {}, page, pages }: PortalPaginationProps) {
  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
    if (target > 1) params.set("page", String(target));
    const search = params.toString();
    return search ? `${path}?${search}` : path;
  };
  const edge = "pointer-events-none opacity-50";

  return (
    <nav aria-label="Страницы" className="flex items-center justify-between gap-3 text-sm">
      <Button asChild variant="outline" size="sm" className={page <= 1 ? edge : undefined}>
        <Link href={href(Math.max(1, page - 1))} aria-disabled={page <= 1}>
          Назад
        </Link>
      </Button>
      <span className="text-muted-foreground">
        Страница {page} из {pages}
      </span>
      <Button asChild variant="outline" size="sm" className={page >= pages ? edge : undefined}>
        <Link href={href(Math.min(pages, page + 1))} aria-disabled={page >= pages}>
          Вперёд
        </Link>
      </Button>
    </nav>
  );
}
