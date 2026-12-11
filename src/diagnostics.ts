/**
 * `DeepCut.diagnose()` in Spotify's DevTools console: one report of what works
 * on this Spotify (search route, journal, APIs, AI connections). Replaces the
 * snippets we used to paste by hand. Never includes API keys.
 */
import { loadConnections } from "./auth/connection";
import { getPlays, journalBackend } from "./journal";
import { appearanceStore } from "./settings/appearance";
import { workingSearchRoute } from "./spotify/catalog";
import { spotifyEnvironment } from "./spotify/environment";
import { getLibraryArtists } from "./spotify/library";
import { getPlayerSnapshot } from "./spotify/nowPlaying";
import { storage } from "./spotify/spicetify";

export async function diagnose(): Promise<Record<string, unknown>> {
  const plays = await getPlays();
  const report = {
    deepCut: __DEEP_CUT_VERSION__,
    ...spotifyEnvironment(),
    searchRouteInUse: workingSearchRoute() ?? "none yet (ask for tracks first)",
    journal: {
      storage: journalBackend(),
      plays: plays.length,
      since: plays[0] ? new Date(plays[0].playedAt).toISOString() : null,
    },
    libraryArtists: (await getLibraryArtists()).length,
    nowPlaying: getPlayerSnapshot().track?.title ?? null,
    ai: loadConnections(storage).map((c) => `${c.provider}:${c.model}`), // never the keys
    orb: appearanceStore.get(),
  };
  console.info("[Deep Cut] diagnostic", report);
  return report;
}

/** Exposes `DeepCut.diagnose()` on window, for the DevTools console. */
export function exposeDiagnostics(): void {
  (window as unknown as { DeepCut?: unknown }).DeepCut = {
    diagnose,
    version: __DEEP_CUT_VERSION__,
  };
}
