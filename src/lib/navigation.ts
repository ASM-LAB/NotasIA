export type SectionId = "elementos" | "notas" | "tareas";

export type AppSection = {
  id: SectionId;
  path: string;
  label: string;
};

export const sections: readonly AppSection[] = [
  { id: "elementos", path: "/elementos", label: "Elementos" },
  { id: "notas", path: "/notas", label: "Notas" },
  { id: "tareas", path: "/tareas", label: "Tareas" },
];

export function getSectionFromPath(pathname: string): AppSection | null {
  if (pathname === "/") {
    return sections[0];
  }

  return sections.find((section) => section.path === pathname) ?? null;
}

export function getPathForSection(sectionId: SectionId): string {
  return sections.find((section) => section.id === sectionId)!.path;
}
