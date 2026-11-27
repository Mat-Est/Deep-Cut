/**
 * Playback actions, isolated here like every other Spotify call.
 * Prefers Spotify's own PlayerAPI (documented by Spicetify under Platform),
 * falls back to Spicetify's helpers.
 */
import { notify } from "./spicetify";

interface PlayerAPI {
  play?: (item: { uri: string }, context: unknown, options: unknown) => Promise<void>;
  addToQueue?: (items: { uri: string }[]) => Promise<void>;
}

const playerApi = (): PlayerAPI | undefined =>
  (Spicetify.Platform as { PlayerAPI?: PlayerAPI } | undefined)?.PlayerAPI;

export async function playTrack(uri: string): Promise<void> {
  if (typeof Spicetify.Player?.playUri === "function") {
    await Spicetify.Player.playUri(uri);
    return;
  }
  const api = playerApi();
  if (!api?.play) throw new Error("No play API available");
  await api.play({ uri }, {}, {});
}

/** Adds tracks to the end of the queue and confirms with a toast. */
export async function queueTracks(uris: string[], message: string): Promise<void> {
  if (uris.length === 0) return;
  const items = uris.map((uri) => ({ uri }));
  const api = playerApi();
  if (typeof api?.addToQueue === "function") {
    await api.addToQueue(items); // Spotify shows its own "Added to queue" toast
    return;
  }
  if (typeof Spicetify.addToQueue !== "function") throw new Error("No queue API available");
  await Spicetify.addToQueue(items);
  notify(message);
}
