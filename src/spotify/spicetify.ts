/**
 * Small, safe wrappers around the global `Spicetify` object.
 *
 * This folder (src/spotify/) is the ONLY place that talks to Spicetify or to
 * Spotify's internal APIs. When a Spotify update breaks something, this is the
 * one place to fix.
 */

/** Optional-chained so a missing API never crashes the extension. */
export function getSpotifyLocale(): string | undefined {
  try {
    return Spicetify.Locale?.getLocale?.();
  } catch {
    return undefined;
  }
}

/** Show a toast notification inside Spotify. */
export function notify(message: string, isError = false): void {
  Spicetify.showNotification(message, isError);
}

/** Persistent key/value storage (localStorage under the hood). */
export const storage = {
  get(key: string): string | null {
    return Spicetify.LocalStorage.get(key);
  },
  set(key: string, value: string): void {
    Spicetify.LocalStorage.set(key, value);
  },
  remove(key: string): void {
    Spicetify.LocalStorage.remove(key);
  },
};

/**
 * Add a button to Spotify's top bar.
 * @param iconSvg Raw SVG markup (use `fill="currentColor"` to follow the theme).
 * @returns a handle to update the tooltip or reach the DOM element.
 */
export function addTopbarButton(
  label: string,
  iconSvg: string,
  onClick: () => void,
): { setLabel: (label: string) => void; setIcon: (svg: string) => void; element: HTMLElement } {
  const button = new Spicetify.Topbar.Button(label, iconSvg, () => onClick());
  return {
    setLabel: (next) => {
      button.label = next;
    },
    // Spicetify's setter puts raw SVG markup in the button (topbar.js).
    setIcon: (svg) => {
      button.icon = svg;
    },
    element: button.element,
  };
}
