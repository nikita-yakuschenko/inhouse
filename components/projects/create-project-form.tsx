"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProjectKindValue } from "@/lib/projects/project-kind";
import { cn } from "@/lib/utils";

export type CatalogMachineOption = {
  id: string;
  name: string;
  isDefault: boolean;
};

export type CatalogSheetFormatOption = {
  id: string;
  materialId: string;
  isDefault: boolean;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  material: { name: string };
};

const fieldClassName = cn(
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

const selectChevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

const selectClassName = cn(
  fieldClassName,
  "cursor-pointer appearance-none bg-no-repeat pr-9",
  "bg-[length:12px_12px] bg-[position:right_12px_center]",
);

export function CreateProjectForm({
  kind,
  machineProfiles,
  pending = false,
  onSubmit,
  formId,
  submitLabel = "Создать расчёт",
  showSubmit = true,
}: {
  kind: ProjectKindValue;
  machineProfiles: CatalogMachineOption[];
  pending?: boolean;
  onSubmit: (formData: FormData) => void;
  formId?: string;
  submitLabel?: string;
  showSubmit?: boolean;
}) {
  const defaultMachine =
    machineProfiles.find((machine) => machine.isDefault)?.id ??
    machineProfiles[0]?.id ??
    "";

  return (
    <form id={formId} action={onSubmit} className="grid content-start gap-4">
      <input type="hidden" name="kind" value={kind} />

      <div className="grid gap-2">
        <Label htmlFor="name">
          {kind === "bar" ? "Название расчёта" : "Заводской номер домокомплекта"}
        </Label>
        <Input
          id="name"
          name="name"
          required
          placeholder={kind === "bar" ? "Например, Погонаж 356" : "Например, ДК-2026-014"}
          disabled={pending}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="contractNumber">Номер договора</Label>
        <Input
          id="contractNumber"
          name="contractNumber"
          required
          placeholder="Например, Д-45/26"
          disabled={pending}
        />
      </div>

      {kind === "sheet" ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor="technology">Технология</Label>
            <select
              id="technology"
              name="technology"
              required
              defaultValue=""
              className={selectClassName}
              style={{ backgroundImage: selectChevron }}
              disabled={pending}
            >
              <option value="" disabled>
                Выберите технологию
              </option>
              <option value="pkd">ПКД (панельно-каркасная)</option>
              <option value="md">МД (модульная)</option>
            </select>
          </div>

          {machineProfiles.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="machineProfileId">Станок</Label>
              <select
                id="machineProfileId"
                name="machineProfileId"
                defaultValue={defaultMachine}
                className={selectClassName}
                style={{ backgroundImage: selectChevron }}
                disabled={pending}
              >
                {machineProfiles.map((machine) => (
                  <option key={machine.id} value={machine.id}>
                    {machine.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="text-muted-foreground text-xs">
            Материал выбирается в проекте перед раскроем — его можно сменить в
            любой момент. Станок добавляется в «Справочниках».
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-xs">
          Заготовки и отрезки добавляются в расчёте — вручную или импортом из
          Excel.
        </p>
      )}

      <div className="grid gap-2">
        <Label htmlFor="description">Описание</Label>
        <textarea
          id="description"
          name="description"
          rows={3}
          className={cn(fieldClassName, "h-auto min-h-20 py-2")}
          disabled={pending}
        />
      </div>

      {showSubmit && (
        <Button
          type="submit"
          className="w-36 justify-self-start"
          disabled={pending}
        >
          {pending ? "Создание…" : submitLabel}
        </Button>
      )}
    </form>
  );
}
