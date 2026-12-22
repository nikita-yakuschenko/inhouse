import { notFound } from "next/navigation";
import Link from "next/link";

import { AppPage } from "@/components/app-page";
import { BarCutPlanHistory } from "@/components/projects/bar-cut-plan-history";
import { CutPlanHistory } from "@/components/projects/cut-plan-history";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import {
  getProjectHeader,
  listProjectBarCutPlans,
  listProjectCutPlans,
} from "@/features/projects/queries";
import { requireAppRole } from "@/lib/auth/session";
import { isEntityId } from "@/lib/id";

export const dynamic = "force-dynamic";

export default async function ProjectCutPlansPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAppRole("estimator");

  const { id } = await params;
  const { page } = await searchParams;

  if (!isEntityId(id)) {
    notFound();
  }

  const project = await getProjectHeader(id);
  if (!project) {
    notFound();
  }

  const isBar = project.kind === "bar";
  const barHistory = isBar ? await listProjectBarCutPlans(id, Number(page)) : null;
  const sheetHistory = isBar ? null : await listProjectCutPlans(id, Number(page));

  return (
    <AppPage
      header={
        <SiteHeader
          breadcrumbs={[
            { label: "Smartcut", href: "/" },
            { label: "Расчёты", href: "/" },
            { label: project.name, href: `/projects/${project.id}` },
            { label: "История расчётов" },
          ]}
        />
      }
    >
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">История расчётов</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {project.name}. Прошлые расчёты хранятся, пока их не удалят вручную.
              Текущий — самый свежий.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${project.id}`}>К проекту</Link>
          </Button>
        </div>

        {barHistory ? (
          <BarCutPlanHistory projectId={project.id} data={barHistory} />
        ) : sheetHistory ? (
          <CutPlanHistory projectId={project.id} data={sheetHistory} />
        ) : null}
      </div>
    </AppPage>
  );
}
