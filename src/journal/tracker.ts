/**
 * Turns player events into Plays. Pure logic (no Spicetify), unit-tested.
 *
 * A track counts as "played" after 30 s of actual listening (pauses
 * excluded), or half of it for tracks shorter than a minute: the same idea
 * as Spotify's own "stream" counting.
 */
import type { Play, TrackInfo } from "./types";

export const MIN_LISTEN_MS = 30_000;

export function counts(listenedMs: number, durationMs?: number): boolean {
  const threshold = durationMs ? Math.min(MIN_LISTEN_MS, durationMs / 2) : MIN_LISTEN_MS;
  return listenedMs >= threshold;
}

export class PlayTracker {
  private current: {
    track: TrackInfo;
    startedAt: number;
    listenedMs: number;
    since: number | null;
  } | null = null;

  constructor(
    private readonly onPlay: (play: Play) => void,
    private readonly now: () => number = Date.now,
  ) {}

  /** Feed the latest player state (track + playing). */
  update(track: TrackInfo | null, playing: boolean): void {
    const at = this.now();
    if (this.current && this.current.track.uri === track?.uri) {
      if (playing && this.current.since === null) this.current.since = at;
      if (!playing && this.current.since !== null) {
        this.current.listenedMs += at - this.current.since;
        this.current.since = null;
      }
      return;
    }
    this.flush();
    this.current = track
      ? { track, startedAt: at, listenedMs: 0, since: playing ? at : null }
      : null;
  }

  /** Close the current track (track change, Spotify closing). */
  flush(): void {
    const c = this.current;
    if (!c) return;
    const listenedMs = c.listenedMs + (c.since !== null ? this.now() - c.since : 0);
    this.current = null;
    if (!counts(listenedMs, c.track.durationMs)) return;
    this.onPlay({
      ...c.track,
      playedAt: c.startedAt,
      listenedMs: c.track.durationMs ? Math.min(listenedMs, c.track.durationMs) : listenedMs,
    });
  }
}
