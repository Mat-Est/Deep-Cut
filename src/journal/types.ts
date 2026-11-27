/** One listening event recorded by Deep Cut's journal. */
export interface Play {
  uri: string;
  title: string;
  artists: string[];
  album: string;
  /** When the track started (ms since epoch). */
  playedAt: number;
  /** How long it was actually played (pauses excluded), in ms. */
  listenedMs: number;
  /** Track length in ms, if known. */
  durationMs?: number;
}

/** A track as read from the player, before it becomes a Play. */
export interface TrackInfo {
  uri: string;
  title: string;
  artists: string[];
  album: string;
  durationMs?: number;
}
