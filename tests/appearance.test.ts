import { describe, expect, it } from "vitest";
import type { KeyValueStorage } from "../src/auth/connection";
import { DEFAULT_APPEARANCE, loadAppearance, saveAppearance } from "../src/settings/appearance";
import { CAT, ORB_ICONS, pixelsToSvg } from "../src/ui/orbIcons";

const memory = (): KeyValueStorage => {
  const data = new Map<string, string>();
  return {
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  };
};

describe("pixel art", () => {
  it("merges horizontal runs into rectangles", () => {
    expect(pixelsToSvg([".##.#", "#...."])).toBe(
      '<rect x="1" y="0" width="2" height="1"/><rect x="4" y="0" width="1" height="1"/><rect x="0" y="1" width="1" height="1"/>',
    );
  });

  it("draws 16×16 icons", () => {
    expect(CAT).toHaveLength(16);
    CAT.forEach((row) => expect(row).toHaveLength(16));
    ORB_ICONS.forEach((icon) => expect(icon.svg).toContain('viewBox="0 0 16 16"'));
  });
});

describe("appearance settings", () => {
  it("round-trips and defaults", () => {
    const storage = memory();
    expect(loadAppearance(storage)).toEqual(DEFAULT_APPEARANCE);
    saveAppearance(storage, { icon: "cat", color: "#ff4f9a", animation: "music" });
    expect(loadAppearance(storage)).toEqual({ icon: "cat", color: "#ff4f9a", animation: "music" });
  });

  it("rejects unsafe or unknown values", () => {
    const storage = memory();
    storage.set(
      "deep-cut:appearance",
      JSON.stringify({ icon: "dragon", color: "red;background:url(x)", animation: "disco" }),
    );
    expect(loadAppearance(storage)).toEqual(DEFAULT_APPEARANCE);
  });
});
