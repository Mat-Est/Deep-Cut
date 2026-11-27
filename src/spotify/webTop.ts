/**
 * Spotify's own "top artists / tracks" (what Wrapped uses), through the public
 * Web API like harbassan's Statistics app. For Spicetify extensions this API
 * often answers 429 (shared quota of the desktop app's token), so: one try per
 * session, then we rely on Deep Cut's own journal. Never throws.
 */
import { trace } from "../log";

export interface SpotifyTops {
  artists: string[];
  tracks: { title: string; artist: string }[];
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;

let blocked = false;
const cache = new Map<string, SpotifyTops>();

async function get(url: string): Promise<Json | null> {
  const response = await Spicetify.CosmosAsync.get(url);
  if (!isObject(response) || response["code"] || response["error"]) {
    throw new Error(`Web API ${isObject(response) ? String(response["code"] ?? "error") : "?"}`);
  }
  return response;
}

const items = (r: Json | null) =>
  r && Array.isArray(r["items"]) ? r["items"].filter(isObject) : [];

/** range: "short_term" (~4 weeks), "medium_term" (~6 months), "long_term" (~1 year+). */
export async function getSpotifyTops(range = "short_term"): Promise<SpotifyTops | null> {
  if (cache.has(range)) return cache.get(range) ?? null;
  if (blocked || typeof Spicetify.CosmosAsync?.get !== "function") return null;
  try {
    const base = "https://api.spotify.com/v1/me/top";
    const [artists, tracks] = await Promise.all([
      get(`${base}/artists?limit=20&time_range=${range}`),
      get(`${base}/tracks?limit=20&time_range=${range}`),
    ]);
    const tops: SpotifyTops = {
      artists: items(artists)
        .map((a) => String(a["name"] ?? ""))
        .filter(Boolean),
      tracks: items(tracks).map((t) => ({
        title: String(t["name"] ?? ""),
        artist:
          Array.isArray(t["artists"]) && isObject(t["artists"][0])
            ? String(t["artists"][0]["name"] ?? "")
            : "",
      })),
    };
    cache.set(range, tops);
    trace(`Spotify tops (${range}): ${tops.artists.length} artists`);
    return tops;
  } catch (error) {
    blocked = true; // usually 429: don't insist this session
    trace(
      "Spotify tops unavailable, using the journal only:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}
