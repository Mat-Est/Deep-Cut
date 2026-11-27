import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const coma = {
  uri: "spotify:track:coma",
  name: "Coma White",
  artists: { items: [{ profile: { name: "Marilyn Manson" } }] },
  albumOfTrack: { name: "Mechanical Animals", coverArt: { sources: [] } },
};
const beautiful = { ...coma, uri: "spotify:track:bp", name: "The Beautiful People" };
const graphqlAnswer = (tracks: unknown[]) => ({
  data: { searchV2: { tracksV2: { items: tracks.map((data) => ({ item: { data } })) } } },
});

// catalog.ts keeps the working route in a module variable: reload it per test.
async function loadCatalog() {
  vi.resetModules();
  return import("../src/spotify/catalog");
}

beforeEach(() => vi.spyOn(console, "info").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("findTrack", () => {
  it("uses searchModalResults, the search that works on Spotify 1.3.11", async () => {
    // Shape observed on a real Spotify 1.3.11: searchV2.topResultsV2.itemsV2[].item.data
    const answer = {
      data: {
        searchV2: {
          topResultsV2: {
            itemsV2: [
              {
                item: {
                  __typename: "TrackResponseWrapper",
                  data: { __typename: "Track", ...coma },
                },
              },
            ],
          },
        },
      },
    };
    const request = vi.fn(async () => answer);
    vi.stubGlobal("Spicetify", {
      GraphQL: {
        Definitions: { searchModalResults: { op: "searchModalResults" }, searchSuggestions: {} },
        Request: request,
      },
      CosmosAsync: { get: vi.fn(async () => ({ code: 429 })) },
    });
    const { findTrack } = await loadCatalog();
    expect((await findTrack("Marilyn Manson", "Coma White"))?.uri).toBe("spotify:track:coma");
    expect(request).toHaveBeenCalledWith({ op: "searchModalResults" }, expect.anything());
  });

  it("uses Spotify's internal search when available", async () => {
    const request = vi.fn(async () => graphqlAnswer([coma, beautiful]));
    const cosmos = vi.fn();
    vi.stubGlobal("Spicetify", {
      GraphQL: { Definitions: { searchTracks: { op: "searchTracks" } }, Request: request },
      CosmosAsync: { get: cosmos },
    });
    const { findTrack } = await loadCatalog();
    expect(await findTrack("Marilyn Manson", "Coma White")).toMatchObject({
      uri: "spotify:track:coma",
      album: "Mechanical Animals",
    });
    expect(request).toHaveBeenCalledWith(
      { op: "searchTracks" },
      expect.objectContaining({ searchTerm: "Coma White Marilyn Manson", limit: 10 }),
    );
    expect(cosmos).not.toHaveBeenCalled();
  });

  it("falls back to the Web API when GraphQL is missing", async () => {
    const cosmos = vi.fn(async () => ({
      tracks: {
        items: [
          { uri: "spotify:track:coma", name: "Coma White", artists: [{ name: "Marilyn Manson" }] },
        ],
      },
    }));
    vi.stubGlobal("Spicetify", { GraphQL: { Definitions: {} }, CosmosAsync: { get: cosmos } });
    const { findTrack } = await loadCatalog();
    expect((await findTrack("Marilyn Manson", "Coma White"))?.uri).toBe("spotify:track:coma");
  });

  it("returns null (not another song) for an invented title", async () => {
    vi.stubGlobal("Spicetify", {
      GraphQL: {
        Definitions: { searchTracks: {} },
        Request: vi.fn(async () => graphqlAnswer([coma, beautiful])),
      },
      CosmosAsync: { get: vi.fn(async () => ({ tracks: { items: [] } })) },
    });
    const { findTrack } = await loadCatalog();
    expect(await findTrack("Marilyn Manson", "Titre Inventé")).toBeNull();
  });

  it("throws when every route fails (so the UI can say Spotify is unreachable)", async () => {
    vi.stubGlobal("Spicetify", {
      GraphQL: {
        Definitions: { searchTracks: {} },
        Request: vi.fn(async () => ({ errors: [{ message: "x" }] })),
      },
      CosmosAsync: { get: vi.fn(async () => ({ code: 429, error: "Too Many Requests" })) },
    });
    const { findTrack } = await loadCatalog();
    await expect(findTrack("Marilyn Manson", "Coma White")).rejects.toThrow();
  });
});
