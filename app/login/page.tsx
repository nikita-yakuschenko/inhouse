import Link from "next/link";

import { IconAlertCircle, IconCalculator, IconScissors } from "@tabler/icons-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ERROR_MESSAGES: Record<string, string> = {
  config: "Вход не настроен: не заданы параметры приложения Битрикс24 на сервере.",
  state: "Сессия входа устарела. Попробуйте войти ещё раз.",
  missing_code: "Битрикс24 не вернул код авторизации. Попробуйте войти ещё раз.",
  inactive: "Сотрудник неактивен в портале Битрикс24 или доступ отключён администратором.",
  portal_inactive: "Сотрудник неактивен в портале Битрикс24. Обратитесь к администратору портала.",
  disabled: "Доступ к приложению закрыт администратором. Обратитесь к администратору Smartcut.",
  no_email: "В профиле сотрудника не указан email — вход невозможен.",
  no_organization: "В системе нет ни одной организации. Обратитесь к администратору.",
  oauth_failed: "Не удалось получить доступ к порталу Битрикс24. Попробуйте ещё раз позже.",
};

function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <img
        src="/logo_smartcut.svg"
        alt=""
        width={48}
        height={48}
        className="size-12 shrink-0 rounded-xl"
      />
      <span className="text-xl font-semibold tracking-tight">Smartcut</span>
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error
    ? (ERROR_MESSAGES[error] ?? "Не удалось войти. Попробуйте ещё раз.")
    : null;

  return (
    <main className="grid min-h-svh grid-cols-1 bg-background lg:grid-cols-[1.05fr_1fr]">
      <h1 className="sr-only">Smartcut — вход для сотрудников</h1>

      <section className="hidden flex-col border-r bg-muted/40 px-12 py-12 lg:flex xl:px-16">
        <Brand />
        <div className="my-auto max-w-md py-12">
          <p className="text-3xl font-semibold tracking-tight text-balance xl:text-4xl">
            Расчёт и раскрой панелей дома
          </p>
          <p className="mt-4 text-base text-pretty text-muted-foreground">
            Smartcut ведёт заказ от расчёта материалов до карты раскроя.
          </p>
          <div className="mt-8 flex flex-col gap-3 text-sm">
            <p className="flex items-start gap-3">
              <IconCalculator
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              <span>
                <span className="font-medium text-foreground">Сметчик</span>{" "}
                считает заказы и готовит раскрой.
              </span>
            </p>
            <p className="flex items-start gap-3">
              <IconScissors
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              <span>
                <span className="font-medium text-foreground">Оператор</span>{" "}
                получает задания на раскрой.
              </span>
            </p>
          </div>
        </div>
      </section>

      <section className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-12 sm:px-10 lg:min-h-0">
        <Brand className="lg:hidden" />

        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl">Вход</CardTitle>
            <CardDescription>
              Только для сотрудников портала Битрикс24
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {message ? (
              <Alert variant="destructive">
                <IconAlertCircle />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            ) : null}
            <Button asChild size="lg" className="h-11 w-full sm:text-base">
              <Link href="/api/auth/b24/start">Войти через Битрикс24</Link>
            </Button>
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              Если вход не открывается, обратитесь к администратору Smartcut.
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
