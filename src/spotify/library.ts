/**
 * Artists the user already knows from their library: followed artists and the
 * artists of saved albums. Uses Spotify's internal LibraryAPI.getContents
 * (filters "1" = artists, "0" = albums), as harbassan/spicetify-apps (MIT)
 * does in its Library app; checked on Spotify 1.3.11.
 */
import { trace } from "../log";

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;

interface LibraryAPI {
  getContents?: (options: Record<string, unknown>) => Promise<unknown>;
}
const libraryApi = () =>
  (Spicetify.Platform as { LibraryAPI?: LibraryAPI } | undefined)?.LibraryAPI;

/** Names of artists found in a getContents page (artist items or album artists). */
export function artistNamesFromPage(page: unknown): string[] {
  const items = isObject(page) && Array.isArray(page["items"]) ? page["items"] : [];
  const names: string[] = [];
  for (const item of items) {
    if (!isObject(item)) continue;
    if (typeof item["uri"] === "string" && item["uri"].startsWith("spotify:artist:")) {
      if (typeof item["name"] === "string") names.push(item["name"]);
    }
    for (const artist of Array.isArray(item["artists"]) ? item["artists"] : []) {
      if (isObject(artist) && typeof artist["name"] === "string") names.push(artist["name"]);
    }
  }
  return names;
}

async function collect(filter: string, max: number): Promise<string[]> {
  const api = libraryApi();
  if (typeof api?.getContents !== "function") return [];
  const names: string[] = [];
  for (let offset = 0; offset < max; offset += 50) {
    const page = await api.getContents({ filters: [filter], offset, limit: 50 });
    const found = artistNamesFromPage(page);
    names.push(...found);
    const total =
      isObject(page) && typeof page["totalLength"] === "number" ? page["totalLength"] : 0;
    if (found.length === 0 || offset + 50 >= total) break;
  }
  return names;
}

let cache: { at: number; names: string[] } | null = null;
const CACHE_MS = 6 * 60 * 60 * 1000; // 6 h

/** Followed artists + artists of saved albums (cached 6 h). Never throws. */
export async function getLibraryArtists(): Promise<string[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.names;
  try {
    const names = [...(await collect("1", 500)), ...(await collect("0", 500))];
    cache = { at: Date.now(), names };
    trace(`library: ${names.length} artist names`);
    return names;
  } catch (error) {
    trace("library unavailable:", error instanceof Error ? error.message : error);
    return cache?.names ?? [];
  }
}
