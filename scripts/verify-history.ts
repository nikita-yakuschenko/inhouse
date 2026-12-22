import "dotenv/config";
import assert from "node:assert/strict";
import prisma from "@/lib/db/prisma";
import { calculateProject } from "@/features/cut-plans/service";
import { getProjectById, listProjectCutPlans } from "@/features/projects/queries";
import { generateEntityId, generateEntityIds } from "@/lib/id";
import { SEED_IDS } from "@/lib/seed-ids";

async function main() {
  const user = await prisma.user.create({
    data: {
      id: generateEntityId(),
      organizationId: SEED_IDS.organization,
      name: "Проверочный сметчик",
      email: `verify-${Date.now()}@example.com`,
      role: "estimator",
    },
  });
  const projectId = generateEntityId();
  const panelId = generateEntityId();

  const project = await prisma.project.create({
    data: {
      id: projectId,
      organizationId: SEED_IDS.organization,
      name: "Проверка истории",
      contractNumber: "HIST-1",
      technology: "pkd",
      materialId: SEED_IDS.material,
      sheetFormatId: SEED_IDS.sheetFormat,
      machineProfileId: SEED_IDS.machineProfile,
      status: "draft",
      mode: "production",
      panels: { create: { id: panelId, name: "Спецификация", sortOrder: 0 } },
    },
  });

  const partIds = generateEntityIds(4);
  await prisma.part.createMany({
    data: Array.from({ length: 4 }, (_, index) => ({
      id: partIds[index]!,
      projectId: project.id,
      panelId,
      name: `Деталь ${index + 1}`,
      code: `P-${index + 1}`,
      widthMm: 500 + index * 20,
      heightMm: 400 + index * 20,
      quantity: 1,
      allowRotation: true,
      shapeType: "rectangle" as const,
    })),
  });

  // 1. Два пересчёта подряд — две записи, текущая последняя.
  const firstId = await calculateProject(project.id, user.id);
  const secondId = await calculateProject(project.id, user.id);

  const plans = await prisma.cutPlan.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "asc" },
  });
  assert.equal(plans.length, 2, "после двух пересчётов должно быть 2 расчёта");
  assert.notEqual(firstId, secondId);
  assert.equal(plans[1]!.id, secondId, "текущий — последний расчёт");
  assert.equal(plans[1]!.createdByUserId, user.id, "записан автор расчёта");

  const firstPlanSheets = await prisma.cutPlanSheet.count({ where: { cutPlanId: firstId } });
  assert.ok(firstPlanSheets > 0, "у первого расчёта сохранены листы");

  const current = await getProjectById(project.id);
  assert.equal(current!.panels.flatMap((p) => p.cutPlans)[0]!.id, secondId);

  // 2. Открытие старого расчёта не меняет текущий.
  const oldView = await getProjectById(project.id, firstId);
  const oldViewPlans = oldView!.panels.flatMap((p) => p.cutPlans);
  assert.equal(oldViewPlans.length, 1);
  assert.equal(oldViewPlans[0]!.id, firstId);
  const currentAfterView = await getProjectById(project.id);
  assert.equal(currentAfterView!.panels.flatMap((p) => p.cutPlans)[0]!.id, secondId);

  // 3. Пагинация списка: 25 расчётов → 2 страницы по 20, новые сверху.
  const extraIds = generateEntityIds(23);
  const base = Date.now();
  await prisma.cutPlan.createMany({
    data: extraIds.map((id, index) => ({
      id,
      projectId: project.id,
      panelId,
      machineProfileId: SEED_IDS.machineProfile,
      createdByUserId: user.id,
      algorithmVersion: "verify",
      status: "calculated" as const,
      totalSheetsCount: index + 1,
      wastePercent: 12.5,
      createdAt: new Date(base + (index + 1) * 1000),
    })),
  });

  const firstPage = await listProjectCutPlans(project.id, 1);
  assert.equal(firstPage.total, 25);
  assert.equal(firstPage.pages, 2);
  assert.equal(firstPage.rows.length, 20);
  assert.equal(firstPage.rows[0]!.isCurrent, true, "самый свежий помечен текущим");
  assert.equal(firstPage.rows.filter((row) => row.isCurrent).length, 1);
  assert.equal(firstPage.rows[1]!.isCurrent, false);
  const dates = firstPage.rows.map((row) => row.createdAt);
  assert.deepEqual(dates, [...dates].sort().reverse(), "сортировка: новые сверху");
  assert.ok(firstPage.rows.every((row) => row.authorName === user.name));
  assert.ok(firstPage.rows.every((row) => row.machineName.length > 0));

  const secondPage = await listProjectCutPlans(project.id, 2);
  assert.equal(secondPage.page, 2);
  assert.equal(secondPage.rows.length, 5);
  assert.ok(secondPage.rows.every((row) => !row.isCurrent));

  const clamped = await listProjectCutPlans(project.id, 99);
  assert.equal(clamped.page, 2);

  // 4. Удаление одного расчёта не трогает остальные.
  await prisma.cutPlan.delete({ where: { id: firstId } });
  const afterDelete = await prisma.cutPlan.count({ where: { projectId: project.id } });
  assert.equal(afterDelete, 24);
  assert.equal(await prisma.cutPlanSheet.count({ where: { cutPlanId: firstId } }), 0);
  assert.equal(
    (await prisma.cutPlan.findFirst({
      where: { projectId: project.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }))!.id,
    extraIds[extraIds.length - 1],
  );

  console.log("OK", {
    author: user.name,
    plansAfterTwoCalculations: plans.length,
    firstPlanSheets,
    pages: firstPage.pages,
    page1: firstPage.rows.length,
    page2: secondPage.rows.length,
    afterManualDelete: afterDelete,
  });

  await prisma.project.delete({ where: { id: project.id } });
  assert.equal(await prisma.cutPlan.count({ where: { projectId: project.id } }), 0);
  await prisma.user.delete({ where: { id: user.id } });
}

main()
  .then(() => {
    process.exitCode = 0;
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
