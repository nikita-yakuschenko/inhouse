import { redirect } from "next/navigation";

import { AppPage } from "@/components/app-page";
import { EstimatorCalculationsTable } from "@/components/projects/estimator-calculations-table";
import { NewCalculationSheet } from "@/components/projects/new-calculation-sheet";
import { SiteHeader } from "@/components/site-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCatalogDefaults, getProjects } from "@/features/projects/queries";
import { serializeProjectListRows } from "@/features/projects/serialize-project-list";
import { getAppRole } from "@/lib/auth/session";
import { getWorkspaceLabels } from "@/lib/auth/workspace-labels";
import { withNoBreakSpaces } from "@/lib/ui/typography";

export const dynamic = "force-dynamic";

export default async function EstimatorHomePage() {
  const role = await getAppRole();
  if (role === "operator") {
    redirect("/operator");
  }

  const labels = getWorkspaceLabels("estimator");
  const [projects, catalog] = await Promise.all([getProjects(), getCatalogDefaults()]);
  const rows = serializeProjectListRows(projects);

  return (
    <AppPage
      header={
        <SiteHeader
          breadcrumbs={[
            { label: "Smartcut", href: "/" },
            { label: labels.section },
          ]}
          actions={
            <NewCalculationSheet
              labels={labels}
              materials={catalog.materials}
              sheetFormats={catalog.sheetFormats}
              machineProfiles={catalog.machineProfiles}
            />
          }
        />
      }
    >
      <div className="mx-auto flex w-full max-w-[88rem] flex-1 flex-col gap-4 px-4 py-4 sm:px-6 md:gap-5 md:py-5 lg:px-8">
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="border-b px-5 pt-4 pb-4! sm:px-6">
            <CardTitle>{withNoBreakSpaces(labels.tableTitle)}</CardTitle>
            <CardDescription className="max-w-prose">
              {withNoBreakSpaces(labels.tableDescription)}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <EstimatorCalculationsTable
              rows={rows}
              emptyMessage={withNoBreakSpaces(labels.emptyList)}
              sheetFormats={catalog.sheetFormats}
              machineProfiles={catalog.machineProfiles}
            />
          </CardContent>
        </Card>
      </div>
    </AppPage>
  );
}
