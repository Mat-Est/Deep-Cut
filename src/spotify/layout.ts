/**
 * Where to place the Deep Cut drawer inside Spotify's window.
 *
 * The drawer used to cover the full window height, so its close button sat
 * right on top of the window's own close button (top-right on Windows).
 * Now it floats BELOW the top bar and ABOVE the player bar.
 *
 * Positions are read from the orb itself (which lives in the top bar) and from
 * Spicetify's stable class names (`Root__top-bar`, `Root__globalNav`,
 * `Root__now-playing-bar`, see css-map.json in spicetify/cli). If any of them
 * is missing after a Spotify update, we fall back to sane defaults.
 */

export interface DrawerInsets {
  /** Distance from the top of the window, in px. */
  top: number;
  /** Distance from the bottom of the window, in px. */
  bottom: number;
}

export interface LayoutMeasures {
  viewportHeight: number;
  /** Bottom edge of the top bar / orb, if found. */
  topBarBottom?: number | undefined;
  /** Top edge of the player bar, if found. */
  playerBarTop?: number | undefined;
}

const GAP = 8;
const DEFAULT_TOP = 72;
const DEFAULT_BOTTOM = GAP;
const MIN_HEIGHT = 240;

/** Pure function (unit-tested): measures in, insets out. */
export function computeDrawerInsets(m: LayoutMeasures): DrawerInsets {
  const usable = (v: number | undefined): v is number =>
    typeof v === "number" && Number.isFinite(v) && v > 0 && v < m.viewportHeight;

  const top = usable(m.topBarBottom) ? Math.round(m.topBarBottom) + GAP : DEFAULT_TOP;
  const bottom = usable(m.playerBarTop)
    ? Math.round(m.viewportHeight - m.playerBarTop) + GAP
    : DEFAULT_BOTTOM;

  // On a tiny window, give up the bottom margin rather than squashing the drawer.
  if (m.viewportHeight - top - bottom < MIN_HEIGHT) {
    return { top, bottom: DEFAULT_BOTTOM };
  }
  return { top, bottom };
}

/** Read the current layout from the DOM. `anchor` is the orb element. */
export function readDrawerInsets(anchor: Element | null): DrawerInsets {
  const bottomOf = (el: Element | null) => el?.getBoundingClientRect().bottom;
  const topBar =
    document.querySelector(".Root__top-bar") ?? document.querySelector(".Root__globalNav");
  const topBarBottom = Math.max(bottomOf(topBar) ?? 0, bottomOf(anchor) ?? 0) || undefined;
  const playerBar = document.querySelector(".Root__now-playing-bar");

  return computeDrawerInsets({
    viewportHeight: window.innerHeight,
    topBarBottom,
    playerBarTop: playerBar?.getBoundingClientRect().top,
  });
}
