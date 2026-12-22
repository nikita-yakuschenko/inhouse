export const PROJECT_TECHNOLOGY_VALUES = ["pkd", "md", "frame"] as const;

export type ProjectTechnologyValue = (typeof PROJECT_TECHNOLOGY_VALUES)[number];

export const PROJECT_TECHNOLOGY_OPTIONS: {
  value: ProjectTechnologyValue;
  label: string;
  shortLabel: string;
}[] = [
  { value: "pkd", label: "ПКД (панельно-каркасная)", shortLabel: "ПКД" },
  { value: "md", label: "МД (модульная)", shortLabel: "МД" },
  { value: "frame", label: "Каркасная", shortLabel: "Каркасная" },
];

export function projectTechnologyLabel(
  technology: string | null | undefined,
): string {
  if (!technology) return "—";
  return (
    PROJECT_TECHNOLOGY_OPTIONS.find((option) => option.value === technology)
      ?.label ?? technology
  );
}

export function projectTechnologyShortLabel(
  technology: string | null | undefined,
): string | null {
  if (!technology) return null;
  return (
    PROJECT_TECHNOLOGY_OPTIONS.find((option) => option.value === technology)
      ?.shortLabel ?? null
  );
}
