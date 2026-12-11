/**
 * The journal: records what the user listens to (from Spotify's player events)
 * into IndexedDB, on their computer only. Started once at extension startup.
 */
import { trace } from "../log";
import { getPlayerSnapshot, onPlayerChange } from "../spotify/nowPlaying";
import { type JournalStore, memoryStore, resilientStore } from "./store";
import { PlayTracker } from "./tracker";
import type { Play } from "./types";

let store: JournalStore = memoryStore();
let backend = "not started";
/** For diagnostics: where the journal is stored. */
export const journalBackend = () => backend;
const listeners = new Set<() => void>();

export function startJournal(): void {
  store = resilientStore((name) => {
    backend = name;
    trace(`journal stored in ${name}`);
  });
  const tracker = new PlayTracker((play) => {
    void store
      .add(play)
      .then(() => {
        trace(`journal: ${play.artists[0]} — ${play.title}`);
        listeners.forEach((l) => l());
      })
      .catch((error: unknown) => trace("journal write failed:", error));
  });
  const feed = () => {
    const { track, playing } = getPlayerSnapshot();
    tracker.update(track, playing);
  };
  onPlayerChange(feed);
  feed();
  // Count the track playing when Spotify closes.
  window.addEventListener("beforeunload", () => tracker.flush());
}

export const getPlays = (): Promise<Play[]> => store.all().catch(() => []);
export const clearJournal = (): Promise<void> => store.clear();
/** Re-render stats when a new play is recorded. Returns an unsubscribe function. */
export function onJournalChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
