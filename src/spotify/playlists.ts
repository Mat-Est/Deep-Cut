/**
 * Create a playlist in the user's library, like harbassan's Statistics app
 * ("Turn Into Playlist"): Spotify's internal RootlistAPI.createPlaylist then
 * PlaylistAPI.add (both present on Spotify 1.3.11). No Web API involved.
 */
interface RootlistAPI {
  createPlaylist?: (name: string, position: { before: string }) => Promise<string>;
}
interface PlaylistAPI {
  add?: (playlistUri: string, uris: string[], position: { before: string }) => Promise<void>;
}
interface HistoryAPI {
  push?: (location: { pathname: string }) => void;
}
const platform = () =>
  Spicetify.Platform as
    { RootlistAPI?: RootlistAPI; PlaylistAPI?: PlaylistAPI; History?: HistoryAPI } | undefined;

/** Creates the playlist at the top of the library and returns its URI. */
export async function createPlaylist(name: string, trackUris: string[]): Promise<string> {
  const { RootlistAPI: rootlist, PlaylistAPI: playlists } = platform() ?? {};
  if (typeof rootlist?.createPlaylist !== "function" || typeof playlists?.add !== "function") {
    throw new Error("Playlist APIs unavailable");
  }
  const playlistUri = await rootlist.createPlaylist(name, { before: "start" });
  if (trackUris.length > 0) await playlists.add(playlistUri, trackUris, { before: "start" });
  return playlistUri;
}

/** Opens a playlist page inside Spotify ("spotify:playlist:ID" → /playlist/ID). */
export function openPlaylist(playlistUri: string): void {
  const id = playlistUri.split(":").pop();
  if (id) platform()?.History?.push?.({ pathname: `/playlist/${id}` });
}
