/**
 * Turn any Spotify search response into a flat list of tracks.
 *
 * Spotify answers in two shapes depending on the route we use:
 *  - internal GraphQL ("searchTracks" / "searchDesktop"), e.g.
 *    data.searchV2.tracksV2.items[].item.data = { uri, name, artists.items[].profile.name,
 *    albumOfTrack.{name, coverArt.sources[]}, duration.totalMilliseconds, playability.playable }
 *  - public Web API: tracks.items[] = { uri, name, artists[].name, album.{name, images[]}, duration_ms }
 *
 * Neither is documented for extensions and both change over time, so instead
 * of following one exact path we walk the whole response and keep every
 * object that looks like a track (a "spotify:track:" URI and a name).
 * Pure function: unit-tested with both shapes.
 */
import type { SpotifyTrackItem } from "./matching";

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;
const asString = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function artistNames(track: Json): string[] {
  // Track pages use firstArtist/otherArtists instead of artists.
  const split = ["firstArtist", "otherArtists"].flatMap((k) =>
    isObject(track[k]) ? asArray((track[k] as Json)["items"]) : [],
  );
  const raw = split.length ? split : track["artists"];
  // GraphQL: { items: [{ profile: { name } }] } — Web API: [{ name }]
  const list = Array.isArray(raw) ? raw : isObject(raw) ? asArray(raw["items"]) : [];
  return list
    .map((a) =>
      isObject(a)
        ? (asString(isObject(a["profile"]) ? a["profile"]["name"] : undefined) ??
          asString(a["name"]))
        : undefined,
    )
    .filter((n): n is string => Boolean(n));
}

function images(album: Json | undefined): { url: string; width: number | null }[] {
  if (!album) return [];
  const cover = album["coverArt"];
  const raw = isObject(cover) ? asArray(cover["sources"]) : asArray(album["images"]);
  return raw
    .filter(isObject)
    .map((i) => ({
      url: asString(i["url"]) ?? "",
      width: typeof i["width"] === "number" ? i["width"] : null,
    }))
    .filter((i) => i.url);
}

function toItem(track: Json): SpotifyTrackItem | null {
  const uri = asString(track["uri"]);
  const name = asString(track["name"]);
  if (!uri?.startsWith("spotify:track:") || !name) return null;
  // Region-locked / unavailable tracks can't be played: skip them.
  const playability = track["playability"];
  if (isObject(playability) && playability["playable"] === false) return null;

  const album = isObject(track["albumOfTrack"])
    ? track["albumOfTrack"]
    : isObject(track["album"])
      ? track["album"]
      : undefined;
  const duration = track["duration"];
  const durationMs =
    isObject(duration) && typeof duration["totalMilliseconds"] === "number"
      ? duration["totalMilliseconds"]
      : typeof track["duration_ms"] === "number"
        ? track["duration_ms"]
        : undefined;

  return {
    uri,
    name,
    artists: artistNames(track).map((n) => ({ name: n })),
    album: { name: asString(album?.["name"]) ?? "", images: images(album) },
    ...(durationMs ? { duration_ms: durationMs } : {}),
  };
}

/** Every track found anywhere in `response`, in order, without duplicates. */
export function extractTracks(response: unknown, maxNodes = 20_000): SpotifyTrackItem[] {
  const found = new Map<string, SpotifyTrackItem>();
  const stack: unknown[] = [response];
  let visited = 0;
  while (stack.length > 0 && visited++ < maxNodes) {
    const node = stack.shift();
    if (Array.isArray(node)) {
      stack.unshift(...node);
      continue;
    }
    if (!isObject(node)) continue;
    const item = toItem(node);
    if (item) {
      if (!found.has(item.uri)) found.set(item.uri, item);
      continue; // don't dig into a track (its album/artists aren't tracks)
    }
    stack.unshift(...Object.values(node));
  }
  return [...found.values()];
}
