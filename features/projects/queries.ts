import prisma from "@/lib/db/prisma";
import { ensurePanelsForProject } from "@/features/panels/ensure-panels";
import { paginationWindow } from "@/lib/pagination";
import type { CutPlanStatus } from "@/app/generated/prisma/client";

/** История расчётов проекта — 20 записей на страницу, как в списке сотрудников. */
export const CUT_PLAN_HISTORY_PAGE_SIZE = 20;

export type CutPlanHistoryRow = {
  id: string;
  createdAt: string;
  authorName: string | null;
  machineName: string | null;
  sheetsCount: number;
  wastePercent: number | null;
  status: CutPlanStatus;
  isCurrent: boolean;
};

export type BarCutPlanHistoryRow = {
  id: string;
  createdAt: string;
  authorName: string | null;
  machineName: string | null;
  stockLengths: number[];
  barsCount: number;
  cutsCount: number;
  stockMeters: number;
  wastePercent: number | null;
  status: CutPlanStatus;
  isCurrent: boolean;
};

export type BarCutPlanHistoryPage = {
  rows: BarCutPlanHistoryRow[];
  page: number;
  pages: number;
  total: number;
};

export type CutPlanHistoryPage = {
  rows: CutPlanHistoryRow[];
  page: number;
  pages: number;
  total: number;
};

const panelCutPlanInclude = {
  orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  take: 1,
  include: {
    createdBy: { select: { name: true } },
    machineProfile: { select: { name: true } },
    sheets: {
      orderBy: { sheetIndex: "asc" as const },
      include: {
        placements: true,
        operations: { orderBy: { sequenceNumber: "asc" as const } },
        plannedOffcuts: true,
      },
    },
  },
};

export async function getRecentProjectsForNav(limit = 5) {
  return prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, name: true },
  });
}

/** Список проектов без карт раскроя — иначе layout/home съедают память. */
export async function getProjects() {
  return prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      panels: {
        orderBy: { sortOrder: "asc" },
        include: {
          parts: { select: { id: true, name: true, code: true, quantity: true } },
          cutPlans: {
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 1,
            select: {
              id: true,
              totalSheetsCount: true,
              wastePercent: true,
            },
          },
        },
      },
      barSegments: { select: { id: true, quantity: true } },
      barCutPlans: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { id: true, totalBarsCount: true, wastePercent: true },
      },
    },
  });
}

/** Раскрой проекта: последний по createdAt, либо конкретный расчёт для просмотра истории. */
function projectDetailInclude(cutPlanId?: string) {
  return {
    material: true,
    sheetFormat: true,
    panels: {
      orderBy: { sortOrder: "asc" as const },
      include: {
        parts: {
          orderBy: [{ code: "asc" as const }, { createdAt: "asc" as const }],
        },
        cutPlans: {
          ...panelCutPlanInclude,
          where: cutPlanId ? { id: cutPlanId } : undefined,
        },
      },
    },
    barSegments: { orderBy: { sortOrder: "asc" as const } },
    barStocks: { orderBy: { sortOrder: "asc" as const } },
    barCutPlans: {
      where: cutPlanId ? { id: cutPlanId } : undefined,
      orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
      take: 1,
      include: { createdBy: { select: { name: true } } },
    },
  };
}

export async function getProjectById(projectId: string, cutPlanId?: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectDetailInclude(cutPlanId),
  });

  if (!project) {
    return null;
  }

  if (project.kind === "sheet" && project.panels.length === 0) {
    await ensurePanelsForProject(projectId);
    return prisma.project.findUnique({
      where: { id: projectId },
      include: projectDetailInclude(cutPlanId),
    });
  }

  return project;
}

export async function getCatalogDefaults() {
  const [materials, sheetFormats, machineProfiles] = await Promise.all([
    prisma.material.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.sheetFormat.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { material: true },
    }),
    prisma.machineProfile.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // Decimal нельзя передавать в Client Components — только number/string/plain.
  return {
    materials: materials.map((material) => ({
      ...material,
      thicknessMm: Number(material.thicknessMm),
      densityKgM2:
        material.densityKgM2 == null ? null : Number(material.densityKgM2),
      pricePerM2: material.pricePerM2 == null ? null : Number(material.pricePerM2),
    })),
    sheetFormats: sheetFormats.map((sheet) => ({
      ...sheet,
      thicknessMm: Number(sheet.thicknessMm),
      pricePerSheet:
        sheet.pricePerSheet == null ? null : Number(sheet.pricePerSheet),
      material: {
        ...sheet.material,
        thicknessMm: Number(sheet.material.thicknessMm),
        densityKgM2:
          sheet.material.densityKgM2 == null
            ? null
            : Number(sheet.material.densityKgM2),
        pricePerM2:
          sheet.material.pricePerM2 == null
            ? null
            : Number(sheet.material.pricePerM2),
      },
    })),
    machineProfiles: machineProfiles.map((machine) => ({
      ...machine,
      defaultKerfMm: Number(machine.defaultKerfMm),
    })),
  };
}

export async function getOperatorAssignments() {
  const projects = await getProjects();

  return projects.flatMap((project) => {
    if (project.kind === "bar") {
      return [];
    }
    return project.panels
      .filter((panel) => panel.cutPlans.length > 0)
      .map((panel) => {
        const cutPlan = panel.cutPlans[0]!;
        const partsCount = panel.parts.length;
        const partsQuantity = panel.parts.reduce((sum, part) => sum + part.quantity, 0);

        return {
          projectId: project.id,
          projectName: project.name,
          panelId: panel.id,
          panelName: panel.name,
          sheetsCount: cutPlan.totalSheetsCount,
          wastePercent: cutPlan.wastePercent,
          partsCount,
          partsQuantity,
        };
      });
  });
}

export async function getLatestCutPlanForPanel(panelId: string) {
  return prisma.cutPlan.findFirst({
    where: { panelId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: {
      sheets: {
        orderBy: { sheetIndex: "asc" },
        include: {
          placements: { include: { part: true } },
          operations: { orderBy: { sequenceNumber: "asc" } },
          plannedOffcuts: true,
        },
      },
    },
  });
}

/** Только шапка проекта для страницы истории — без карт раскроя. */
export async function getProjectHeader(projectId: string) {
  return prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, kind: true },
  });
}

/** Расчёты проекта с пагинацией: новые сверху, текущий — самый свежий по createdAt. */
export async function listProjectCutPlans(
  projectId: string,
  requestedPage?: number,
): Promise<CutPlanHistoryPage> {
  const total = await prisma.cutPlan.count({ where: { projectId } });
  const { page, pages, skip } = paginationWindow(
    total,
    requestedPage,
    CUT_PLAN_HISTORY_PAGE_SIZE,
  );

  const [rows, current] = await Promise.all([
    prisma.cutPlan.findMany({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: CUT_PLAN_HISTORY_PAGE_SIZE,
      select: {
        id: true,
        createdAt: true,
        status: true,
        totalSheetsCount: true,
        wastePercent: true,
        createdBy: { select: { name: true } },
        machineProfile: { select: { name: true } },
      },
    }),
    prisma.cutPlan.findFirst({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    }),
  ]);

  return {
    page,
    pages,
    total,
    rows: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      authorName: row.createdBy?.name ?? null,
      machineName: row.machineProfile?.name ?? null,
      sheetsCount: row.totalSheetsCount,
      wastePercent:
        row.wastePercent === null || row.wastePercent === undefined
          ? null
          : Number(row.wastePercent),
      status: row.status,
      isCurrent: row.id === current?.id,
    })),
  };
}

/** История погонажных расчётов: те же правила, свои колонки. */
export async function listProjectBarCutPlans(
  projectId: string,
  requestedPage?: number,
): Promise<BarCutPlanHistoryPage> {
  const total = await prisma.barCutPlan.count({ where: { projectId } });
  const { page, pages, skip } = paginationWindow(
    total,
    requestedPage,
    CUT_PLAN_HISTORY_PAGE_SIZE,
  );

  const [rows, current] = await Promise.all([
    prisma.barCutPlan.findMany({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: CUT_PLAN_HISTORY_PAGE_SIZE,
      select: {
        id: true,
        createdAt: true,
        status: true,
        totalBarsCount: true,
        totalCuts: true,
        totalStockMm: true,
        wastePercent: true,
        stockLengthsJson: true,
        createdBy: { select: { name: true } },
        project: { select: { machineProfile: { select: { name: true } } } },
      },
    }),
    prisma.barCutPlan.findFirst({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    }),
  ]);

  return {
    page,
    pages,
    total,
    rows: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      authorName: row.createdBy?.name ?? null,
      machineName: row.project.machineProfile?.name ?? null,
      stockLengths: Array.isArray(row.stockLengthsJson)
        ? row.stockLengthsJson.filter((value): value is number => typeof value === "number")
        : [],
      barsCount: row.totalBarsCount,
      cutsCount: row.totalCuts,
      stockMeters: Number(row.totalStockMm) / 1000,
      wastePercent:
        row.wastePercent === null || row.wastePercent === undefined
          ? null
          : Number(row.wastePercent),
      status: row.status,
      isCurrent: row.id === current?.id,
    })),
  };
}
