import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.spyOn(console, "info").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function load() {
  vi.resetModules();
  return import("../src/spotify/metadata");
}

describe("describeUri (right-click)", () => {
  it("names an artist with queryArtistOverview", async () => {
    const request = vi.fn(async () => ({
      data: { artistUnion: { profile: { name: "Portishead" } } },
    }));
    vi.stubGlobal("Spicetify", {
      GraphQL: { Definitions: { queryArtistOverview: {} }, Request: request },
      Locale: { getLocale: () => "fr" },
      Player: { data: null },
    });
    const { describeUri } = await load();
    expect(await describeUri("spotify:artist:p")).toEqual({ type: "artist", artist: "Portishead" });
    expect(request).toHaveBeenCalledWith(
      {},
      { uri: "spotify:artist:p", locale: "fr", includePrerelease: false },
    );
  });

  it("names the track playing right now without any request", async () => {
    vi.stubGlobal("Spicetify", {
      Player: {
        data: {
          item: { uri: "spotify:track:r", name: "Roads", artists: [{ name: "Portishead" }] },
          isPaused: false,
        },
      },
      GraphQL: { Definitions: {} },
    });
    const { describeUri } = await load();
    expect(await describeUri("spotify:track:r")).toEqual({
      type: "track",
      title: "Roads",
      artist: "Portishead",
    });
  });

  it("falls back to Spotify's track page query (firstArtist shape)", async () => {
    vi.stubGlobal("Spicetify", {
      Player: { data: null },
      GraphQL: {
        Definitions: { getTrack: {} },
        Request: vi.fn(async () => ({
          data: {
            trackUnion: {
              uri: "spotify:track:h",
              name: "Hurt",
              firstArtist: { items: [{ profile: { name: "Nine Inch Nails" } }] },
            },
          },
        })),
      },
      CosmosAsync: { get: vi.fn(async () => ({ code: 429 })) },
    });
    const { describeUri } = await load();
    expect(await describeUri("spotify:track:h")).toEqual({
      type: "track",
      title: "Hurt",
      artist: "Nine Inch Nails",
    });
  });

  it("returns null for anything else", async () => {
    vi.stubGlobal("Spicetify", { Player: { data: null }, GraphQL: { Definitions: {} } });
    const { describeUri } = await load();
    expect(await describeUri("spotify:album:x")).toBeNull();
  });
});
