/**
 * Listening statistics, computed by code (never by the AI).
 * Pure functions over the journal: easy to unit-test, no Spotify access.
 */
import type { Play } from "../journal/types";

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface Period {
  /** Number of days back from `now`; null = since the journal started. */
  days: number | null;
  now: number;
}

export interface RankedArtist {
  name: string;
  plays: number;
  minutes: number;
}

export interface RankedTrack {
  title: string;
  artist: string;
  plays: number;
}

export interface ListeningSummary {
  from: number | null;
  to: number;
  plays: number;
  minutes: number;
  uniqueArtists: number;
  topArtists: RankedArtist[];
  topTracks: RankedTrack[];
  /** Share (0..1) of this period's artists heard for the first time in this period. */
  newArtistsShare: number;
  /**
   * How spread listening is across artists, 0..1 (normalized Shannon
   * entropy): 0 = always the same artist, 1 = every play a different artist.
   */
  diversity: number;
}

/** Case/accents-insensitive key, so "Beyoncé" and "BEYONCE" are one artist. */
export const artistKey = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^the\s+/, "")
    .trim();

/** Normalized Shannon entropy of a distribution of counts. */
export function diversityOf(counts: readonly number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  if (counts.length <= 1 || total === 0) return 0;
  const entropy = counts.reduce((h, c) => (c > 0 ? h - (c / total) * Math.log(c / total) : h), 0);
  return entropy / Math.log(counts.length);
}

export function summarize(allPlays: readonly Play[], period: Period, top = 10): ListeningSummary {
  const from = period.days === null ? null : period.now - period.days * DAY_MS;
  const plays = allPlays.filter(
    (p) => (from === null || p.playedAt >= from) && p.playedAt <= period.now,
  );

  // First time each artist was ever heard (over the whole journal).
  const firstHeard = new Map<string, number>();
  for (const p of allPlays) {
    for (const a of p.artists) {
      const k = artistKey(a);
      const t = firstHeard.get(k);
      if (t === undefined || p.playedAt < t) firstHeard.set(k, p.playedAt);
    }
  }

  const artists = new Map<string, RankedArtist>();
  const tracks = new Map<string, RankedTrack>();
  let listenedMs = 0;
  for (const p of plays) {
    listenedMs += p.listenedMs;
    // Credit the main artist only, so features don't inflate rankings.
    const main = p.artists[0];
    if (main) {
      const k = artistKey(main);
      const entry = artists.get(k) ?? { name: main, plays: 0, minutes: 0 };
      entry.plays += 1;
      entry.minutes += p.listenedMs / 60000;
      artists.set(k, entry);
    }
    const t = tracks.get(p.uri) ?? { title: p.title, artist: main ?? "", plays: 0 };
    t.plays += 1;
    tracks.set(p.uri, t);
  }

  const byPlays = <T extends { plays: number }>(a: T, b: T) => b.plays - a.plays;
  const newArtists =
    from === null
      ? artists.size
      : [...artists.keys()].filter((k) => (firstHeard.get(k) ?? 0) >= from).length;

  return {
    from,
    to: period.now,
    plays: plays.length,
    minutes: Math.round(listenedMs / 60000),
    uniqueArtists: artists.size,
    topArtists: [...artists.values()]
      .sort(byPlays)
      .slice(0, top)
      .map((a) => ({ ...a, minutes: Math.round(a.minutes) })),
    topTracks: [...tracks.values()].sort(byPlays).slice(0, top),
    newArtistsShare: artists.size ? Math.round((newArtists / artists.size) * 100) / 100 : 0,
    diversity: Math.round(diversityOf([...artists.values()].map((a) => a.plays)) * 100) / 100,
  };
}

/** Every artist the user already knows (journal + library), as display names. */
export function knownArtists(plays: readonly Play[], libraryArtists: readonly string[]): string[] {
  const names = new Map<string, string>();
  for (const name of [...libraryArtists, ...plays.flatMap((p) => p.artists)]) {
    const k = artistKey(name);
    if (k && !names.has(k)) names.set(k, name);
  }
  return [...names.values()];
}

export interface DayMinutes {
  /** Local date, YYYY-MM-DD. */
  day: string;
  minutes: number;
}

const localDay = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Listening minutes for each of the last `days` days (oldest first, empty days included). */
export function dailyMinutes(plays: readonly Play[], now: number, days = 14): DayMinutes[] {
  const out: DayMinutes[] = [];
  for (let i = days - 1; i >= 0; i--) out.push({ day: localDay(now - i * DAY_MS), minutes: 0 });
  const index = new Map(out.map((d, i) => [d.day, i]));
  for (const p of plays) {
    const i = index.get(localDay(p.playedAt));
    if (i !== undefined && out[i]) out[i].minutes += p.listenedMs / 60000;
  }
  return out.map((d) => ({ ...d, minutes: Math.round(d.minutes) }));
}

/** Number of plays per hour of the day (0–23, local time) over the last `days` days. */
export function playsByHour(plays: readonly Play[], now: number, days = 30): number[] {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const p of plays) {
    if (p.playedAt < now - days * DAY_MS || p.playedAt > now) continue;
    const h = new Date(p.playedAt).getHours();
    hours[h] = (hours[h] ?? 0) + 1;
  }
  return hours;
}
