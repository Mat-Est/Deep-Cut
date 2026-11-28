/**
 * Minimal type declarations for the parts of the global `Spicetify` object
 * that Deep Cut uses.
 *
 * We deliberately do NOT copy Spicetify's full `globals.d.ts`:
 *  - it is LGPL-licensed, while this project is MIT;
 *  - declaring only what we use makes every dependency on Spotify internals
 *    explicit. Each entry below was checked against the Spicetify docs
 *    (spicetify.app/docs) and the spicetify/cli source (v2.46.7 / v3 rc).
 *
 * Only files in src/spotify/ may touch `Spicetify` (enforced by ESLint).
 */
import type * as ReactNS from "react";

declare global {
  namespace Spicetify {
    /** Spotify's own React instance. */
    const React: typeof ReactNS;
    /**
     * Spotify's own ReactDOM. Spicetify finds it by looking for `createPortal`,
     * so `render` / `createRoot` availability depends on Spotify's React version.
     */
    const ReactDOM: {
      createPortal: (children: ReactNS.ReactNode, container: Element) => ReactNS.ReactPortal;
      render?: (element: ReactNS.ReactElement, container: Element) => void;
      unmountComponentAtNode?: (container: Element) => boolean;
      createRoot?: (container: Element) => {
        render: (element: ReactNS.ReactElement) => void;
        unmount: () => void;
      };
    };

    /** Buttons in the top bar, next to the back/forward arrows. */
    namespace Topbar {
      class Button {
        constructor(
          label: string,
          icon: string,
          onClick: (self: Button) => void,
          disabled?: boolean,
          isRight?: boolean,
        );
        label: string;
        icon: string;
        disabled: boolean;
        element: HTMLElement;
      }
    }

    /** Thin wrapper around localStorage, provided by Spicetify. */
    namespace LocalStorage {
      function get(key: string): string | null;
      function set(key: string, value: string): void;
      function remove(key: string): void;
    }

    namespace Locale {
      /** e.g. "fr", "en", "pt-BR". Optional-chained at call sites: not always present. */
      function getLocale(): string;
    }

    /**
     * Spotify's internal HTTP client. Requests to https://api.spotify.com/v1/...
     * are sent with the user's own session token (no developer app needed).
     * Used the same way by harbassan/spicetify-apps (Statistics).
     */
    namespace CosmosAsync {
      function get(url: string, body?: unknown, headers?: Record<string, string>): Promise<unknown>;
    }

    /**
     * Spotify's internal GraphQL client (the one its own search bar uses).
     * `Definitions` holds the persisted queries found in the installed Spotify
     * by `spicetify apply` (preprocess.go), e.g. "searchTracks", "searchDesktop".
     * `Request` may be undefined if Spotify changed its internals.
     */
    namespace GraphQL {
      const Definitions: Record<string, unknown>;
      const Request:
        | ((
            definition: unknown,
            variables: Record<string, unknown>,
          ) => Promise<{
            data?: unknown;
            errors?: unknown[];
          }>)
        | undefined;
    }

    /** Playback controls (spicetify/cli src/jsHelper/spicetifyWrapper/core.js). */
    namespace Player {
      function playUri(uri: string, context?: unknown, options?: unknown): Promise<void>;
      /**
       * Current player state (Spotify's PlayerAPI state). Shape checked in
       * spicetify/cli player-events.js: `{ item, isPaused, ... }`; typed loosely
       * and read with fallbacks in nowPlaying.ts.
       */
      const data: unknown;
      /** "songchange" (new track) and "onplaypause" (play/pause) events. */
      function addEventListener(type: "songchange" | "onplaypause", callback: () => void): void;
    }

    /**
     * Right-click menu items (spicetify/cli menus.js): `onClick(uris)` and
     * `shouldAdd(uris)` receive the URIs of what was right-clicked.
     */
    namespace ContextMenu {
      class Item {
        constructor(
          name: string,
          onClick: (uris: string[]) => void,
          shouldAdd?: (uris: string[]) => boolean,
          icon?: string,
        );
        register(): void;
      }
    }

    /** Silently add tracks to the end of the queue (player-events.js). */
    function addToQueue(tracks: { uri: string }[]): Promise<void>;

    /** Toast notification at the bottom of the window. */
    function showNotification(message: string, isError?: boolean, msTimeout?: number): void;

    /** Spotify's internal platform APIs. Typed per use in src/spotify/ wrappers. */
    const Platform: unknown;
  }
}

export {};
