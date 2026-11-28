/**
 * The AI puts the tracks it recommends in a fenced block (see systemPrompt.ts):
 *
 *   ```tracks
 *   Slowdive — Alison
 *   Mazzy Star — Fade Into You
 *   ```
 *
 * The code then searches each line in Spotify. These helpers extract that
 * block and hide it from the displayed answer (also while it is streaming).
 */

export interface TrackSuggestion {
  artist: string;
  title: string;
}

export const MAX_SUGGESTIONS = 30;

const BLOCK = /```tracks[^\n]*\n([\s\S]*?)(?:```|$)/g;
/** Optional first line of the block: "playlist: Name suggested by the AI". */
const PLAYLIST_LINE = /^\s*playlist\s*:\s*(.+)$/im;

/** The playlist name the AI suggested in its tracks block, if any. */
export function parsePlaylistName(text: string): string | null {
  for (const match of text.matchAll(BLOCK)) {
    const name = PLAYLIST_LINE.exec(match[1] ?? "")?.[1]
      ?.trim()
      .replace(/^["«“]\s*|\s*["»”]$/g, "");
    if (name) return name.slice(0, 100);
  }
  return null;
}

/** All suggestions found in tracks blocks, de-duplicated, at most 30. */
export function parseTrackBlock(text: string): TrackSuggestion[] {
  const seen = new Set<string>();
  const out: TrackSuggestion[] = [];
  for (const match of text.matchAll(BLOCK)) {
    for (const raw of (match[1] ?? "").split("\n")) {
      if (PLAYLIST_LINE.test(raw)) continue; // the playlist name, not a track
      const suggestion = parseLine(raw);
      if (!suggestion) continue;
      const key = `${suggestion.artist}|${suggestion.title}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(suggestion);
      if (out.length >= MAX_SUGGESTIONS) return out;
    }
  }
  return out;
}

/** "- 1. Artist — Title" → { artist, title }. Accepts —, –, or " - " as separator. */
export function parseLine(raw: string): TrackSuggestion | null {
  const line = raw
    .trim()
    .replace(/^[-*•]\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
  if (!line) return null;
  const separator = [" — ", " – ", " - "].find((sep) => line.includes(sep));
  if (!separator) return null;
  const index = line.indexOf(separator);
  const artist = line.slice(0, index).trim();
  const title = line
    .slice(index + separator.length)
    .trim()
    .replace(/^["«“]\s*|\s*["»”]$/g, "")
    .trim();
  return artist && title ? { artist, title } : null;
}

/** The answer without tracks blocks (an unfinished block is hidden too). */
export function stripTrackBlock(text: string): string {
  return text
    .replace(BLOCK, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** True while a tracks block has started but not finished streaming. */
export function isWritingTrackBlock(text: string): boolean {
  const start = text.lastIndexOf("```tracks");
  return start !== -1 && text.indexOf("```", start + 9) === -1;
}
