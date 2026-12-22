import Link from "next/link";

import { DeleteCutPlanButton } from "@/components/projects/delete-cut-plan-button";
import { PortalPagination } from "@/components/portal-pagination";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BarCutPlanHistoryPage } from "@/features/projects/queries";
import { CUT_PLAN_STATUS_LABELS } from "@/lib/auth/workspace-labels";
import { formatCutPlanCreatedAt } from "@/lib/cut-plan/history-format";

function formatProfile(row: BarCutPlanHistoryPage["rows"][number]) {
  if (row.machineName) return row.machineName;
  if (row.stockLengths.length === 0) return "—";
  return row.stockLengths.map((lengthMm) => `${lengthMm} мм`).join(" · ");
}

function formatMeters(meters: number) {
  return `${meters.toLocaleString("ru-RU", {
    maximumFractionDigits: 1,
  })} м`;
}

export function BarCutPlanHistory({
  projectId,
  data,
}: {
  projectId: string;
  data: BarCutPlanHistoryPage;
}) {
  const path = `/projects/${projectId}/plans`;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Всего расчётов: {data.total}</p>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <Table className="min-w-[62rem]">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Когда</TableHead>
              <TableHead>Кто считал</TableHead>
              <TableHead>Станок / профиль</TableHead>
              <TableHead className="text-right">Заготовок</TableHead>
              <TableHead className="text-right">Резов</TableHead>
              <TableHead className="text-right">Метраж</TableHead>
              <TableHead className="text-right">Отход</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="pr-4 text-right">Действие</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((row) => {
              const createdAtLabel = formatCutPlanCreatedAt(row.createdAt);

              return (
                <TableRow key={row.id}>
                  <TableCell className="pl-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="whitespace-nowrap tabular-nums">
                        {createdAtLabel}
                      </span>
                      {row.isCurrent ? <Badge variant="secondary">Текущий</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell>{row.authorName ?? "—"}</TableCell>
                  <TableCell>{formatProfile(row)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.barsCount}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.cutsCount}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatMeters(row.stockMeters)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.wastePercent === null
                      ? "—"
                      : `${row.wastePercent.toFixed(1)}%`}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {CUT_PLAN_STATUS_LABELS[row.status] ?? row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`${path}/${row.id}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        Открыть
                      </Link>
                      <DeleteCutPlanButton
                        projectId={projectId}
                        cutPlanId={row.id}
                        createdAtLabel={createdAtLabel}
                        kind="bar"
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}

            {data.rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="py-10 text-center text-muted-foreground"
                >
                  Расчётов пока нет.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      {data.total > 0 ? (
        <PortalPagination path={path} page={data.page} pages={data.pages} />
      ) : null}
    </div>
  );
}
