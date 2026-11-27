import { describe, expect, it } from "vitest";
import { computeDrawerInsets } from "../src/spotify/layout";

describe("computeDrawerInsets", () => {
  it("sits below the top bar and above the player bar", () => {
    expect(
      computeDrawerInsets({ viewportHeight: 900, topBarBottom: 64, playerBarTop: 810 }),
    ).toEqual({ top: 72, bottom: 98 });
  });

  it("falls back to defaults when Spotify's layout can't be found", () => {
    expect(computeDrawerInsets({ viewportHeight: 900 })).toEqual({ top: 72, bottom: 8 });
  });

  it("ignores nonsense measures", () => {
    expect(
      computeDrawerInsets({ viewportHeight: 900, topBarBottom: 2000, playerBarTop: -5 }),
    ).toEqual({ top: 72, bottom: 8 });
  });

  it("drops the bottom margin on very small windows", () => {
    expect(
      computeDrawerInsets({ viewportHeight: 400, topBarBottom: 64, playerBarTop: 310 }),
    ).toEqual({ top: 72, bottom: 8 });
  });
});
