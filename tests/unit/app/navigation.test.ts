import { describe, expect, it } from "vitest";
import {
  getAppRootUrl,
  getPathForSection,
  getSectionFromPath,
  sections,
} from "../../../src/lib/navigation";

describe("app section navigation", () => {
  it("resolves the root path to Elementos", () => {
    expect(getSectionFromPath("/")).toEqual(sections[0]);
  });

  it.each(sections)("resolves $path to $label", (section) => {
    expect(getSectionFromPath(section.path)).toEqual(section);
    expect(getPathForSection(section.id)).toBe(section.path);
  });

  it("resolves routes under the GitHub Pages project path", () => {
    const basePath = "/NotasIA/";

    expect(getSectionFromPath("/NotasIA/", basePath)).toEqual(sections[0]);
    expect(getSectionFromPath("/NotasIA/elementos", basePath)).toEqual(sections[0]);
    expect(getSectionFromPath("/NotasIA/notas/", basePath)).toEqual(sections[1]);
    expect(getPathForSection("tareas", basePath)).toBe("/NotasIA/tareas");
    expect(getAppRootUrl("https://asm-lab.github.io", basePath)).toBe(
      "https://asm-lab.github.io/NotasIA/",
    );
  });

  it("does not resolve unknown paths", () => {
    expect(getSectionFromPath("/otra")).toBeNull();
  });
});
