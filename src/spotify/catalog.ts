/**
 * Search Spotify's catalogue for the tracks the AI suggested.
 *
 * "The code checks, the AI suggests": every suggestion is looked up with the
 * user's own Spotify session (Spicetify.CosmosAsync + the public Web API search
 * endpoint). Anything we can't find is reported as "not found", never replaced
 * by a random track.
 */
import { createLimiter } from "./limiter";
import { type FoundTrack, type SpotifyTrackItem, pickBestMatch, toFoundTrack } from "./matching";

export type { FoundTrack };

const schedule = createLimiter();

interface SearchResponse {
  tracks?: { items?: SpotifyTrackItem[] };
  code?: number;
  error?: { status?: number; message?: string };
}

/** Quotes and other special characters break Spotify's field filters. */
const clean = (s: string) => s.replace(/["'’]/g, " ").replace(/\s+/g, " ").trim();

async function search(query: string, limit: number): Promise<SpotifyTrackItem[]> {
  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`;
  for (let attempt = 0; ; attempt++) {
    const response = (await schedule(() => Spicetify.CosmosAsync.get(url))) as SearchResponse;
    const status = response?.code ?? response?.error?.status;
    // Rate-limited: back off once (1.5 s), then give up on this query.
    if (status === 429 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 1500));
      continue;
    }
    if (status) throw new Error(`Spotify search failed (${status})`);
    return response?.tracks?.items ?? [];
  }
}

/**
 * Find one track. Strict search first (title + artist filters), then a looser
 * full-text search; the best candidate must match BOTH artist and title.
 */
export async function findTrack(artist: string, title: string): Promise<FoundTrack | null> {
  const wanted = { artist, title };
  const strict = await search(`track:${clean(title)} artist:${clean(artist)}`, 5);
  const best = pickBestMatch(strict, wanted);
  if (best) return toFoundTrack(best);
  const loose = await search(`${clean(artist)} ${clean(title)}`, 10);
  const fallback = pickBestMatch(loose, wanted);
  return fallback ? toFoundTrack(fallback) : null;
}
