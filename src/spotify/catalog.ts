/**
 * Search Spotify's catalogue for the tracks the AI suggested.
 *
 * "The code checks, the AI suggests": every suggestion is looked up with the
 * user's own Spotify session. Anything we can't find is reported as
 * "not found", never replaced by a random track.
 *
 * Routes, tried in this order, the first one that works is remembered:
 *  1. Spotify's own internal GraphQL searches (no Web API rate limits); their
 *     names change between Spotify versions, see GRAPHQL_SEARCHES;
 *  2. Web API /v1/search via CosmosAsync — public API, heavily rate-limited
 *     for the desktop client's token (429), so only a last resort.
 * Responses are read with a tolerant extractor (extract.ts).
 */
import { trace } from "../log";
import { extractTracks } from "./extract";
import { createLimiter } from "./limiter";
import { type FoundTrack, type SpotifyTrackItem, pickBestMatch, toFoundTrack } from "./matching";

export type { FoundTrack };

const schedule = createLimiter(3, 100);

type Route = {
  name: string;
  search: (query: string, limit: number) => Promise<SpotifyTrackItem[]>;
};

/** Variables accepted by Spotify's search queries (extra ones are ignored). */
const graphqlVariables = (query: string, limit: number) => ({
  searchTerm: query,
  offset: 0,
  limit,
  numberOfTopResults: Math.min(limit, 10),
  includeAudiobooks: false,
  includeArtistHasConcertsField: false,
  includePreReleases: false,
  includeLocalConcertsField: false,
  includeAuthors: false,
});

function graphqlRoute(operation: string): Route {
  return {
    name: `graphql:${operation}`,
    search: async (query, limit) => {
      const definition = Spicetify.GraphQL?.Definitions?.[operation];
      const request = Spicetify.GraphQL?.Request;
      if (!definition || typeof request !== "function") throw new Error("unavailable");
      const result = await schedule(() => request(definition, graphqlVariables(query, limit)));
      if (!result?.data && result?.errors?.length) {
        throw new Error(`GraphQL errors: ${JSON.stringify(result.errors).slice(0, 200)}`);
      }
      return extractTracks(result?.data);
    },
  };
}

/** After a 429, leave the Web API alone for a while instead of hammering it. */
let webApiBlockedUntil = 0;

const webApiRoute: Route = {
  name: "webapi",
  search: async (query, limit) => {
    if (Date.now() < webApiBlockedUntil) throw new Error("Web API paused after a 429");
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`;
    const response = (await schedule(() => Spicetify.CosmosAsync.get(url))) as {
      code?: number;
      error?: { status?: number } | string;
    };
    const status =
      response?.code ?? (typeof response?.error === "object" ? response.error.status : undefined);
    if (status === 429) webApiBlockedUntil = Date.now() + 10 * 60_000;
    if (status) throw new Error(`Web API ${status}`);
    return extractTracks(response);
  },
};

/**
 * Spotify renames its internal queries between versions. Checked on a real
 * Spotify 1.3.11 (2026-11): "searchModalResults" and "searchSuggestions" work
 * with the variables above and return tracks; "searchTracks"/"searchDesktop"
 * (older versions) no longer exist there, and the Web API answers 429.
 * Unknown names are skipped instantly, so older Spotify versions keep working.
 */
const GRAPHQL_SEARCHES = [
  "searchModalResults",
  "searchSuggestions",
  "searchTracks",
  "searchDesktop",
];
const ROUTES: Route[] = [...GRAPHQL_SEARCHES.map(graphqlRoute), webApiRoute];
let preferred: Route | null = null;

/** For diagnostics: the search route that last worked, if any. */
export const workingSearchRoute = () => preferred?.name ?? null;

/**
 * Search with the remembered route first. A route that throws is skipped;
 * one that answers with no tracks lets the next route try too (in case its
 * response format changed). Throws only if every route failed.
 */
async function search(query: string, limit = 10): Promise<SpotifyTrackItem[]> {
  const order = preferred ? [preferred, ...ROUTES.filter((r) => r !== preferred)] : ROUTES;
  let answered = false;
  for (const route of order) {
    try {
      const tracks = await route.search(query, limit);
      answered = true;
      if (tracks.length > 0) {
        if (preferred !== route) trace(`Spotify search: using ${route.name}`);
        preferred = route;
        return tracks;
      }
    } catch (error) {
      trace(
        `Spotify search via ${route.name} failed:`,
        error instanceof Error ? error.message : error,
      );
      if (preferred === route) preferred = null;
    }
  }
  if (!answered) throw new Error("Every Spotify search route failed");
  return [];
}

/**
 * Find one track: "title artist" first, then the title alone (helps when the
 * AI spells the artist differently). The candidate must match BOTH artist and
 * title (matching.ts), so a wrong suggestion is never swapped for another song.
 */
export async function findTrack(artist: string, title: string): Promise<FoundTrack | null> {
  const wanted = { artist, title };
  const first = pickBestMatch(await search(`${title} ${artist}`), wanted);
  if (first) return toFoundTrack(first);
  const second = pickBestMatch(await search(title, 20), wanted);
  return second ? toFoundTrack(second) : null;
}
