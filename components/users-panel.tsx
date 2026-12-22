"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { PortalPagination } from "@/components/portal-pagination";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { setUserActive, setUserRole } from "@/features/auth/user-actions";
import { APP_ROLES, ROLE_LABELS, type AppRole } from "@/lib/auth/roles";
import type { DirectoryUser } from "@/lib/auth/user-directory";

type UsersPanelProps = {
  users: DirectoryUser[];
  total: number;
  page: number;
  pages: number;
  q: string;
  currentUserId: string;
};

function lastSeenLabel(value: number | null) {
  if (!value) return "не входил";
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Moscow",
  }).format(new Date(value));
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function UsersPanel({
  users: initialUsers,
  total,
  page,
  pages,
  q,
  currentUserId,
}: UsersPanelProps) {
  const [users, setUsers] = useState(initialUsers);
  const [pendingId, setPendingId] = useState<string | null>(null);

  function replaceUser(id: string, patch: Partial<DirectoryUser>) {
    setUsers((list) =>
      list.map((user) => (user.id === id ? { ...user, ...patch } : user)),
    );
  }

  async function changeRole(user: DirectoryUser, role: AppRole) {
    setPendingId(user.id);
    const result = await setUserRole(user.id, role);
    setPendingId(null);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    replaceUser(user.id, { role });
    toast.success(`Роль: ${ROLE_LABELS[role]}`);
  }

  async function toggleActive(user: DirectoryUser) {
    setPendingId(user.id);
    const next = !user.isActive;
    const result = await setUserActive(user.id, next);
    setPendingId(null);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    replaceUser(user.id, { isActive: next });
    toast.success(next ? "Доступ открыт" : "Доступ закрыт");
  }

  return (
    <div className="flex flex-col gap-4">
      {q ? (
        <p className="text-sm text-muted-foreground">
          Найдено: {users.length} из {total}
        </p>
      ) : null}

      <form action="/settings/users" method="get" className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Поиск по имени или email"
          aria-label="Поиск по имени или email"
          className="h-9 w-full max-w-xs rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
        />
        <Button type="submit" variant="outline" size="sm">
          Найти
        </Button>
        {q ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/settings/users">Сбросить</Link>
          </Button>
        ) : null}
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <Table className="min-w-[52rem]">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Сотрудник</TableHead>
              <TableHead>Роль</TableHead>
              <TableHead>Последний вход</TableHead>
              <TableHead>Доступ</TableHead>
              <TableHead className="pr-4 text-right">Действие</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const self = user.id === currentUserId;
              const pending = pendingId === user.id;

              return (
                <TableRow key={user.id}>
                  <TableCell className="pl-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-8 rounded-full">
                        {user.photoUrl ? (
                          <AvatarImage src={user.photoUrl} alt="" referrerPolicy="no-referrer" />
                        ) : null}
                        <AvatarFallback className="rounded-full text-xs">
                          {initials(user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{user.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={user.role}
                      disabled={self || pending}
                      onValueChange={(value) => changeRole(user, value as AppRole)}
                    >
                      <SelectTrigger size="sm" aria-label={`Роль ${user.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {APP_ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {lastSeenLabel(user.lastSeenAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.isActive ? "secondary" : "destructive"}>
                      {user.isActive ? "Активен" : "Отключён"}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant={user.isActive ? "destructive" : "outline"}
                      disabled={self || pending}
                      title={self ? "Нельзя отключить собственный доступ" : undefined}
                      onClick={() => toggleActive(user)}
                    >
                      {user.isActive ? "Отключить" : "Включить"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}

            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  {q ? "Сотрудники не найдены." : "Список сотрудников пуст."}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      {total > 0 ? (
        <PortalPagination path="/settings/users" query={{ q }} page={page} pages={pages} />
      ) : null}
    </div>
  );
}
