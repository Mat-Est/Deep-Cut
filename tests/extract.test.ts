import { describe, expect, it } from "vitest";
import { extractTracks } from "../src/spotify/extract";

/** Shape of Spotify's internal GraphQL search (searchV2.tracksV2). */
const graphql = {
  searchV2: {
    tracksV2: {
      items: [
        {
          item: {
            data: {
              __typename: "Track",
              uri: "spotify:track:coma",
              name: "Coma White",
              duration: { totalMilliseconds: 341000 },
              playability: { playable: true },
              artists: {
                items: [{ uri: "spotify:artist:mm", profile: { name: "Marilyn Manson" } }],
              },
              albumOfTrack: {
                uri: "spotify:album:ma",
                name: "Mechanical Animals",
                coverArt: { sources: [{ url: "https://i.scdn.co/a", width: 64, height: 64 }] },
              },
            },
          },
        },
        {
          item: {
            data: {
              uri: "spotify:track:blocked",
              name: "Unavailable here",
              playability: { playable: false },
              artists: { items: [{ profile: { name: "X" } }] },
            },
          },
        },
      ],
    },
  },
};

/** Shape of the public Web API /v1/search. */
const webApi = {
  tracks: {
    items: [
      {
        uri: "spotify:track:fear",
        name: "Man That You Fear",
        duration_ms: 369000,
        artists: [{ name: "Marilyn Manson" }],
        album: {
          name: "Antichrist Superstar",
          images: [{ url: "https://i.scdn.co/b", width: 300 }],
        },
      },
    ],
  },
};

describe("extractTracks", () => {
  it("reads Spotify's GraphQL search results and skips unplayable tracks", () => {
    expect(extractTracks(graphql)).toEqual([
      {
        uri: "spotify:track:coma",
        name: "Coma White",
        artists: [{ name: "Marilyn Manson" }],
        album: { name: "Mechanical Animals", images: [{ url: "https://i.scdn.co/a", width: 64 }] },
        duration_ms: 341000,
      },
    ]);
  });

  it("reads Web API search results", () => {
    expect(extractTracks(webApi)[0]).toMatchObject({
      uri: "spotify:track:fear",
      artists: [{ name: "Marilyn Manson" }],
      album: { name: "Antichrist Superstar" },
      duration_ms: 369000,
    });
  });

  it("ignores albums/artists and survives junk", () => {
    expect(extractTracks({ uri: "spotify:album:x", name: "Album" })).toEqual([]);
    expect(extractTracks(null)).toEqual([]);
    expect(extractTracks("nope")).toEqual([]);
  });
});
