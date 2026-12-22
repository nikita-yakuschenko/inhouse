import { AppPage } from "@/components/app-page";
import { SiteHeader } from "@/components/site-header";
import { UsersPanel } from "@/components/users-panel";
import { requireAdminUser } from "@/lib/auth/session";
import { listUsers } from "@/lib/auth/user-directory";

export const dynamic = "force-dynamic";

export default async function UsersSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const admin = await requireAdminUser();
  const { q, page } = await searchParams;
  const data = await listUsers({ q, page: Number(page) });

  return (
    <AppPage
      header={
        <SiteHeader
          breadcrumbs={[
            { label: "Smartcut", href: "/" },
            { label: "Настройки", href: "/settings" },
            { label: "Пользователи" },
          ]}
        />
      }
    >
      <div className="flex flex-col gap-6 p-4 lg:p-6">
        <div>
          <h2 className="text-lg font-semibold">Пользователи</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Роли и доступ сотрудников. Вход — только через Битрикс24.
          </p>
        </div>

        <UsersPanel
          users={data.rows}
          total={data.total}
          page={data.page}
          pages={data.pages}
          q={q ?? ""}
          currentUserId={admin.id}
        />
      </div>
    </AppPage>
  );
}
