/**
 * The track currently in Spotify's player, and its play/pause events.
 *
 * `Spicetify.Player.data` is Spotify's PlayerAPI state (`{ item, isPaused }`,
 * see spicetify/cli player-events.js). Field names differ across versions, so
 * every value is read with fallbacks (`item.name` or `item.metadata.title`…).
 */
import type { TrackInfo } from "../journal/types";

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export function readTrack(item: unknown): TrackInfo | null {
  if (!isObject(item)) return null;
  const uri = str(item["uri"]);
  if (!uri?.startsWith("spotify:track:")) return null; // ignore ads, podcasts, local files
  const meta = isObject(item["metadata"]) ? item["metadata"] : {};
  const artists = Array.isArray(item["artists"])
    ? item["artists"]
        .map((a) => (isObject(a) ? str(a["name"]) : undefined))
        .filter((n): n is string => !!n)
    : [];
  if (artists.length === 0 && str(meta["artist_name"])) artists.push(meta["artist_name"] as string);
  const title = str(item["name"]) ?? str(meta["title"]);
  if (!title || artists.length === 0) return null;
  const album =
    (isObject(item["album"]) ? str(item["album"]["name"]) : undefined) ??
    str(meta["album_title"]) ??
    "";
  const duration = item["duration"];
  const durationMs =
    (isObject(duration) && typeof duration["milliseconds"] === "number"
      ? duration["milliseconds"]
      : undefined) ??
    (Number(meta["duration"]) || undefined);
  return { uri, title, artists, album, ...(durationMs ? { durationMs } : {}) };
}

export interface PlayerSnapshot {
  track: TrackInfo | null;
  playing: boolean;
}

export function getPlayerSnapshot(): PlayerSnapshot {
  const data = Spicetify.Player?.data;
  if (!isObject(data)) return { track: null, playing: false };
  return { track: readTrack(data["item"]), playing: data["isPaused"] === false };
}

/** Calls `listener` on every track change and play/pause. */
export function onPlayerChange(listener: (snapshot: PlayerSnapshot) => void): void {
  const fire = () => listener(getPlayerSnapshot());
  Spicetify.Player.addEventListener("songchange", fire);
  Spicetify.Player.addEventListener("onplaypause", fire);
}
