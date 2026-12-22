"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { deleteBarCutPlanAction } from "@/features/bar-cut-plans/actions";
import { deleteCutPlanAction } from "@/features/cut-plans/actions";
import { confirmToast } from "@/lib/ui/notify";

type DeleteCutPlanButtonProps = {
  projectId: string;
  cutPlanId: string;
  createdAtLabel: string;
  kind?: "sheet" | "bar";
};

export function DeleteCutPlanButton({
  projectId,
  cutPlanId,
  createdAtLabel,
  kind = "sheet",
}: DeleteCutPlanButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (pending) return;

    confirmToast({
      title: "Удалить расчёт?",
      description: `Расчёт от ${createdAtLabel} будет удалён вместе с картой раскроя.`,
      confirmLabel: "Удалить",
      cancelLabel: "Отмена",
      onConfirm: () =>
        new Promise<void>((resolve) => {
          startTransition(async () => {
            try {
              const result =
                kind === "bar"
                  ? await deleteBarCutPlanAction(projectId, cutPlanId)
                  : await deleteCutPlanAction(projectId, cutPlanId);
              if (!result.ok) {
                toast.error(result.error);
                return;
              }
              toast.success("Расчёт удалён", { description: createdAtLabel });
              router.refresh();
            } finally {
              resolve();
            }
          });
        }),
    });
  }

  return (
    <button
      type="button"
      className="inline-flex size-8 items-center justify-center text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
      aria-label={`Удалить расчёт от ${createdAtLabel}`}
      title="Удалить расчёт"
      disabled={pending}
      onClick={handleClick}
    >
      <IconTrash className="size-4" stroke={1.75} />
    </button>
  );
}
