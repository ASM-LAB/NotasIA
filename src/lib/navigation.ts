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

const appBasePath = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export function getAppRootPath(basePath = appBasePath): string {
  return basePath.endsWith("/") ? basePath : `${basePath}/`;
}

export function getAppRootUrl(origin: string, basePath = appBasePath): string {
  const normalizedBasePath = getAppRootPath(basePath);
  return normalizedBasePath === "/"
    ? origin
    : new URL(normalizedBasePath, origin).toString();
}

export function getSectionFromPath(
  pathname: string,
  basePath = appBasePath,
): AppSection | null {
  const normalizedBasePath = basePath.endsWith("/") ? basePath : `${basePath}/`;
  let appPath =
    normalizedBasePath !== "/" && pathname.startsWith(normalizedBasePath)
      ? `/${pathname.slice(normalizedBasePath.length)}`
      : pathname;

  if (appPath.length > 1 && appPath.endsWith("/")) {
    appPath = appPath.slice(0, -1);
  }

  if (appPath === "/" || appPath === "") {
    return sections[0];
  }

  return sections.find((section) => section.path === appPath) ?? null;
}

export function getPathForSection(
  sectionId: SectionId,
  basePath = appBasePath,
): string {
  const normalizedBasePath = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const sectionPath = sections.find((section) => section.id === sectionId)!.path;
  return `${normalizedBasePath}${sectionPath.slice(1)}`;
}
