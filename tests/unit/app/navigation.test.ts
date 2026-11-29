import { describe, expect, it } from "vitest";
import { getPathForSection, getSectionFromPath, sections } from "../../../src/lib/navigation";

describe("app section navigation", () => {
  it("resolves the root path to Elementos", () => {
    expect(getSectionFromPath("/")).toEqual(sections[0]);
  });

  it.each(sections)("resolves $path to $label", (section) => {
    expect(getSectionFromPath(section.path)).toEqual(section);
    expect(getPathForSection(section.id)).toBe(section.path);
  });

  it("does not resolve unknown paths", () => {
    expect(getSectionFromPath("/otra")).toBeNull();
  });
});
