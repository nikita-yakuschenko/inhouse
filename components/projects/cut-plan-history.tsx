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
import type { CutPlanHistoryPage } from "@/features/projects/queries";
import { CUT_PLAN_STATUS_LABELS } from "@/lib/auth/workspace-labels";

function formatCreatedAt(isoDate: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Moscow",
  }).format(new Date(isoDate));
}

export function CutPlanHistory({
  projectId,
  data,
}: {
  projectId: string;
  data: CutPlanHistoryPage;
}) {
  const path = `/projects/${projectId}/plans`;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Всего расчётов: {data.total}</p>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <Table className="min-w-[56rem]">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Когда</TableHead>
              <TableHead>Кто считал</TableHead>
              <TableHead>Станок / смена</TableHead>
              <TableHead className="text-right">Листов</TableHead>
              <TableHead className="text-right">Отход</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="pr-4 text-right">Действие</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((row) => {
              const createdAtLabel = formatCreatedAt(row.createdAt);

              return (
                <TableRow key={row.id}>
                  <TableCell className="pl-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="whitespace-nowrap tabular-nums">{createdAtLabel}</span>
                      {row.isCurrent ? <Badge variant="secondary">Текущий</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell>{row.authorName ?? "—"}</TableCell>
                  <TableCell>{row.machineName ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.sheetsCount}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.wastePercent === null ? "—" : `${row.wastePercent.toFixed(1)}%`}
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
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}

            {data.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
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
