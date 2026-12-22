import { redirect } from "next/navigation";

import { AppPage } from "@/components/app-page";
import { EstimatorCalculationsTable } from "@/components/projects/estimator-calculations-table";
import { NewCalculationMenu } from "@/components/projects/new-calculation-menu";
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
      fill
      header={
        <SiteHeader
          breadcrumbs={[
            { label: "Smartcut", href: "/" },
            { label: labels.section },
          ]}
          actions={
            <NewCalculationMenu
              labels={labels}
              machineProfiles={catalog.machineProfiles}
            />
          }
        />
      }
    >
      <div className="flex h-full min-h-0 w-full flex-col gap-4 py-4 md:gap-5 md:py-5">
        <Card className="flex min-h-0 w-full flex-1 flex-col gap-0 overflow-hidden py-0">
          <CardHeader className="shrink-0 border-b px-5 pt-4 pb-4! sm:px-6">
            <CardTitle>{withNoBreakSpaces(labels.tableTitle)}</CardTitle>
            <CardDescription className="max-w-prose">
              {withNoBreakSpaces(labels.tableDescription)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col px-0 pb-0">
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
