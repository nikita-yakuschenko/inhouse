"use server";

import { requireAppRole, requireSessionUser } from "@/lib/auth/session";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db/prisma";
import { entityIdSchema } from "@/lib/id";
import { calculatePanel, calculateProject } from "@/features/cut-plans/service";

export async function calculatePanelAction(projectId: string, panelId: string) {
  await requireAppRole("estimator");
  const user = await requireSessionUser();

  const cutPlanId = await calculatePanel(panelId, user.id);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/plans`);
  revalidatePath(`/operator/projects/${projectId}`);
  revalidatePath("/operator");
  return cutPlanId;
}

export async function calculateProjectAction(projectId: string) {
  await requireAppRole("estimator");
  const user = await requireSessionUser();

  const cutPlanId = await calculateProject(projectId, user.id);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/plans`);
  revalidatePath(`/operator/projects/${projectId}`);
  revalidatePath("/operator");
  return cutPlanId;
}

/** Удаление расчёта — только вручную с подтверждением, без автоудаления старых. */
export async function deleteCutPlanAction(projectId: string, cutPlanId: string) {
  await requireAppRole("estimator");

  const project = entityIdSchema.safeParse(projectId);
  const plan = entityIdSchema.safeParse(cutPlanId);
  if (!project.success || !plan.success) {
    return { ok: false as const, error: "Некорректный идентификатор расчёта" };
  }

  try {
    const existing = await prisma.cutPlan.findUnique({
      where: { id: plan.data },
      select: { projectId: true },
    });
    if (!existing || existing.projectId !== project.data) {
      return { ok: false as const, error: "Расчёт не найден" };
    }

    await prisma.cutPlan.delete({ where: { id: plan.data } });

    revalidatePath(`/projects/${project.data}`);
    revalidatePath(`/projects/${project.data}/plans`);
    revalidatePath(`/operator/projects/${project.data}`);
    revalidatePath("/operator");
    return { ok: true as const };
  } catch (error) {
    console.error("deleteCutPlanAction failed", error);
    return { ok: false as const, error: "Не удалось удалить расчёт" };
  }
}
