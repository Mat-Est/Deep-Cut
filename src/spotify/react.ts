/**
 * Mounting React trees outside Spotify's own component tree.
 *
 * Spotify ships its own React; Spicetify exposes it as `Spicetify.ReactDOM`.
 * Spotify has used React 17/18 so far (`render`), but a future update could
 * move to React 19, where only `createRoot` exists. We support both.
 */
import type { ReactElement } from "react";

export interface MountedRoot {
  render: (element: ReactElement) => void;
  unmount: () => void;
}

export function createReactRoot(container: Element): MountedRoot {
  const dom = Spicetify.ReactDOM;

  if (typeof dom.createRoot === "function") {
    const root = dom.createRoot(container);
    return { render: (el) => root.render(el), unmount: () => root.unmount() };
  }

  if (typeof dom.render === "function") {
    const render = dom.render;
    return {
      render: (el) => render(el, container),
      unmount: () => {
        dom.unmountComponentAtNode?.(container);
      },
    };
  }

  throw new Error("[Deep Cut] No usable ReactDOM API found (render/createRoot).");
}
