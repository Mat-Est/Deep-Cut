import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlaylist, openPlaylist } from "../src/spotify/playlists";

afterEach(() => vi.unstubAllGlobals());

describe("createPlaylist (RootlistAPI + PlaylistAPI)", () => {
  it("creates the playlist at the top of the library, then adds the tracks", async () => {
    const createPlaylistApi = vi.fn(async () => "spotify:playlist:new");
    const add = vi.fn(async () => {});
    const push = vi.fn();
    vi.stubGlobal("Spicetify", {
      Platform: {
        RootlistAPI: { createPlaylist: createPlaylistApi },
        PlaylistAPI: { add },
        History: { push },
      },
    });
    expect(await createPlaylist("Nuits", ["spotify:track:a", "spotify:track:b"])).toBe(
      "spotify:playlist:new",
    );
    expect(createPlaylistApi).toHaveBeenCalledWith("Nuits", { before: "start" });
    expect(add).toHaveBeenCalledWith(
      "spotify:playlist:new",
      ["spotify:track:a", "spotify:track:b"],
      {
        before: "start",
      },
    );
    openPlaylist("spotify:playlist:new");
    expect(push).toHaveBeenCalledWith({ pathname: "/playlist/new" });
  });

  it("fails clearly when Spotify's APIs are missing", async () => {
    vi.stubGlobal("Spicetify", { Platform: {} });
    await expect(createPlaylist("x", [])).rejects.toThrow("Playlist APIs unavailable");
  });
});
