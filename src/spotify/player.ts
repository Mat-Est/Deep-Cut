/** Playback actions, isolated here like every other Spotify call. */
import { notify } from "./spicetify";

export async function playTrack(uri: string): Promise<void> {
  await Spicetify.Player.playUri(uri);
}

/** Adds tracks to the end of the queue (silently), then shows our own toast. */
export async function queueTracks(uris: string[], message: string): Promise<void> {
  if (uris.length === 0) return;
  await Spicetify.addToQueue(uris.map((uri) => ({ uri })));
  notify(message);
}
