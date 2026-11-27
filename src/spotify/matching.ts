/**
 * Pure helpers to decide whether a Spotify search result really is the track
 * the AI suggested (unit-tested; no Spicetify access here).
 */

/** The subset of a Web API track object that we use. */
export interface SpotifyTrackItem {
  uri: string;
  name: string;
  duration_ms?: number;
  artists?: { name: string }[];
  album?: { name?: string; images?: { url: string; width?: number | null }[] };
}

export interface FoundTrack {
  uri: string;
  title: string;
  artists: string;
  album: string;
  imageUrl?: string;
  durationMs?: number;
}

/** Lowercase, no accents, no punctuation, no "(Remastered 2011)" / "- Live" suffixes. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s[-–—]\s.*$/, "") // " - Remastered 2011"
    .replace(/[([].*?[)\]]/g, " ") // "(feat. X)", "[Live]"
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const tokens = (s: string) => new Set(normalize(s).split(" ").filter(Boolean));

/** Share of the wanted words found in the candidate (0..1). */
function overlap(wanted: string, candidate: string): number {
  const w = tokens(wanted);
  if (w.size === 0) return 0;
  const c = tokens(candidate);
  let hits = 0;
  w.forEach((t) => {
    if (c.has(t)) hits++;
  });
  return hits / w.size;
}

function titleScore(wanted: string, candidate: string): number {
  const a = normalize(wanted);
  const b = normalize(candidate);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (b.startsWith(a) || a.startsWith(b)) return 0.9;
  return Math.min(overlap(wanted, candidate), overlap(candidate, wanted));
}

function artistMatches(wanted: string, item: SpotifyTrackItem): boolean {
  const target = normalize(wanted.replace(/^the\s+/i, ""));
  return (item.artists ?? []).some((a) => {
    const name = normalize(a.name.replace(/^the\s+/i, ""));
    return (
      name === target ||
      name.includes(target) ||
      target.includes(name) ||
      overlap(wanted, a.name) >= 0.75
    );
  });
}

/** Best candidate whose artist matches and whose title is close enough, or null. */
export function pickBestMatch(
  items: readonly SpotifyTrackItem[],
  wanted: { artist: string; title: string },
): SpotifyTrackItem | null {
  let best: SpotifyTrackItem | null = null;
  let bestScore = 0;
  for (const item of items) {
    if (!item?.uri || !artistMatches(wanted.artist, item)) continue;
    const score = titleScore(wanted.title, item.name);
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return bestScore >= 0.75 ? best : null;
}

export function toFoundTrack(item: SpotifyTrackItem): FoundTrack {
  const images = [...(item.album?.images ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  const thumb = images.find((i) => (i.width ?? 0) >= 64) ?? images[0];
  return {
    uri: item.uri,
    title: item.name,
    artists: (item.artists ?? []).map((a) => a.name).join(", "),
    album: item.album?.name ?? "",
    ...(thumb ? { imageUrl: thumb.url } : {}),
    ...(item.duration_ms ? { durationMs: item.duration_ms } : {}),
  };
}
