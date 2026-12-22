"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  IconChevronDown,
  IconLayoutGrid,
  IconPlus,
  IconRuler2,
} from "@tabler/icons-react";
import { toast } from "sonner";

import {
  CreateProjectForm,
  type CatalogMachineOption,
} from "@/components/projects/create-project-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createProjectAction } from "@/features/projects/actions";
import type { ProjectKindValue } from "@/lib/projects/project-kind";

const KIND_OPTIONS = [
  {
    kind: "sheet",
    label: "Плитный материал",
    menuHint: "Листовой раскрой: панели и обшивки",
    description:
      "Листовой раскрой. Укажите реквизиты домокомплекта — материал и параметры раскроя настроите в расчёте.",
    icon: IconLayoutGrid,
  },
  {
    kind: "bar",
    label: "Погонаж",
    menuHint: "Заготовки и отрезки",
    description:
      "Заготовки и отрезки. Укажите название и реквизиты — материал добавите в расчёте.",
    icon: IconRuler2,
  },
] as const satisfies ReadonlyArray<{
  kind: ProjectKindValue;
  label: string;
  menuHint: string;
  description: string;
  icon: typeof IconLayoutGrid;
}>;

export function NewCalculationMenu({
  labels,
  machineProfiles,
}: {
  labels: { newItem: string; createSubmit: string };
  machineProfiles: CatalogMachineOption[];
}) {
  const router = useRouter();
  const [openKind, setOpenKind] = useState<ProjectKindValue | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await createProjectAction(formData);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      setOpenKind(null);
      toast.success("Расчёт создан", {
        description: result.name,
      });
      router.push(`/projects/${result.projectId}`);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button">
            <IconPlus className="size-4" />
            {labels.newItem}
            <IconChevronDown className="size-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          {KIND_OPTIONS.map((option) => {
            const Icon = option.icon;

            return (
              <DropdownMenuItem
                key={option.kind}
                onSelect={() => setOpenKind(option.kind)}
                className="items-start gap-2.5 py-2"
              >
                <Icon className="mt-0.5" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{option.label}</span>
                  <span className="text-muted-foreground text-xs">
                    {option.menuHint}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {KIND_OPTIONS.map((option) => {
        const formId = `new-calculation-${option.kind}`;

        return (
          <Dialog
            key={option.kind}
            open={openKind === option.kind}
            onOpenChange={(open) => setOpenKind(open ? option.kind : null)}
          >
            <DialogContent className="flex h-[min(38rem,calc(100vh-4rem))] w-[min(34rem,calc(100vw-2rem))] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none">
              <DialogHeader className="shrink-0 gap-1 border-b py-4 pr-12 pl-6">
                <DialogTitle>{option.label}</DialogTitle>
                <DialogDescription>{option.description}</DialogDescription>
              </DialogHeader>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
                <CreateProjectForm
                  kind={option.kind}
                  formId={formId}
                  machineProfiles={machineProfiles}
                  pending={pending}
                  onSubmit={handleSubmit}
                  showSubmit={false}
                />
              </div>

              <DialogFooter className="shrink-0 border-t px-6 py-4">
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Отмена
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  form={formId}
                  className="w-40"
                  disabled={pending}
                >
                  {pending ? "Создание…" : labels.createSubmit}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        );
      })}
    </>
  );
}
