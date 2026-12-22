import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
    <main className="flex min-h-svh items-center justify-center bg-background px-6 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <img
            src="/logo_smartcut.svg"
            alt="Smartcut"
            width={48}
            height={48}
            className="mb-2 size-12 rounded-xl"
          />
          <CardTitle className="text-xl">Smartcut</CardTitle>
          <CardDescription>
            Вход для сотрудников портала Битрикс24
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {message ? (
            <Alert variant="destructive">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ) : null}
          <Button asChild size="lg" className="w-full">
            <Link href="/api/auth/b24/start">Войти через Битрикс24</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
