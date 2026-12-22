import { notFound } from "next/navigation";

import { AppPage } from "@/components/app-page";
import { BarWorkspace } from "@/components/bar/bar-workspace";
import { EstimatorWorkspace } from "@/components/projects/estimator-workspace";
import { SiteHeader } from "@/components/site-header";
import { getProjectById } from "@/features/projects/queries";
import { serializeBarWorkspace } from "@/features/projects/serialize-bar";
import {
  serializePanelsForClient,
  serializeSheetContext,
} from "@/features/projects/serialize-panels";
import { requireAppRole } from "@/lib/auth/session";
import { isEntityId } from "@/lib/id";

export const dynamic = "force-dynamic";

function formatCreatedAt(date: Date) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Moscow",
  }).format(date);
}

export default async function ProjectCutPlanViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; planId: string }>;
  searchParams: Promise<{ sheet?: string; tab?: string }>;
}) {
  await requireAppRole("estimator");

  const { id, planId } = await params;
  const query = await searchParams;

  if (!isEntityId(id) || !isEntityId(planId)) {
    notFound();
  }

  const project = await getProjectById(id, planId);
  if (!project) {
    notFound();
  }

  const breadcrumbs = (
    <SiteHeader
      breadcrumbs={[
        { label: "Smartcut", href: "/" },
        { label: "Расчёты", href: "/" },
        { label: project.name, href: `/projects/${project.id}` },
        { label: "История расчётов", href: `/projects/${project.id}/plans` },
      ]}
    />
  );

  if (project.kind === "bar") {
    const barPlan = project.barCutPlans[0];
    if (!barPlan || barPlan.id !== planId) {
      notFound();
    }

    const barCreatedAtLabel = formatCreatedAt(barPlan.createdAt);

    return (
      <AppPage fill header={breadcrumbs}>
        <BarWorkspace
          initial={serializeBarWorkspace(project)}
          readOnlyPlan={{
            createdAtLabel: barCreatedAtLabel,
            authorName: barPlan.createdBy?.name ?? null,
          }}
        />
      </AppPage>
    );
  }

  const plan = project.panels
    .flatMap((panel) => panel.cutPlans)
    .find((item) => item.id === planId);
  if (!plan) {
    notFound();
  }

  const createdAtLabel = formatCreatedAt(plan.createdAt);

  return (
    <AppPage
      fill
      header={
        <SiteHeader
          breadcrumbs={[
            { label: "Smartcut", href: "/" },
            { label: "Расчёты", href: "/" },
            { label: project.name, href: `/projects/${project.id}` },
            { label: "История расчётов", href: `/projects/${project.id}/plans` },
            { label: `Расчёт от ${createdAtLabel}` },
          ]}
        />
      }
    >
      <EstimatorWorkspace
        projectId={project.id}
        projectName={project.name}
        contractNumber={project.contractNumber}
        panels={serializePanelsForClient(project.panels)}
        sheetContext={serializeSheetContext(project)}
        sheetFormatId={project.sheetFormatId}
        machineProfileId={project.machineProfileId}
        initialSheetParam={query.sheet ?? null}
        readOnlyPlan={{
          createdAtLabel,
          authorName: plan.createdBy?.name ?? null,
          machineName: plan.machineProfile?.name ?? null,
        }}
      />
    </AppPage>
  );
}
