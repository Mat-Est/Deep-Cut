import { describe, expect, it } from "vitest";
import { artistNamesFromPage } from "../src/spotify/library";
import { readTrack } from "../src/spotify/nowPlaying";

describe("readTrack (player state)", () => {
  it("reads the usual PlayerAPI item", () => {
    expect(
      readTrack({
        uri: "spotify:track:x",
        name: "Coma White",
        artists: [{ name: "Marilyn Manson", uri: "spotify:artist:m" }],
        album: { name: "Mechanical Animals" },
        duration: { milliseconds: 341000 },
      }),
    ).toEqual({
      uri: "spotify:track:x",
      title: "Coma White",
      artists: ["Marilyn Manson"],
      album: "Mechanical Animals",
      durationMs: 341000,
    });
  });

  it("falls back to metadata fields", () => {
    expect(
      readTrack({
        uri: "spotify:track:y",
        metadata: {
          title: "Roads",
          artist_name: "Portishead",
          album_title: "Dummy",
          duration: "305000",
        },
      }),
    ).toMatchObject({
      title: "Roads",
      artists: ["Portishead"],
      album: "Dummy",
      durationMs: 305000,
    });
  });

  it("ignores ads, podcasts and empty states", () => {
    expect(readTrack({ uri: "spotify:ad:1", name: "Ad" })).toBeNull();
    expect(readTrack({ uri: "spotify:episode:1", name: "Podcast" })).toBeNull();
    expect(readTrack(undefined)).toBeNull();
  });
});

describe("artistNamesFromPage (LibraryAPI.getContents)", () => {
  it("collects followed artists and album artists", () => {
    expect(
      artistNamesFromPage({
        items: [
          { type: "artist", uri: "spotify:artist:a", name: "Slowdive" },
          {
            type: "album",
            uri: "spotify:album:b",
            name: "Dummy",
            artists: [{ name: "Portishead" }],
          },
        ],
        totalLength: 2,
      }),
    ).toEqual(["Slowdive", "Portishead"]);
    expect(artistNamesFromPage(null)).toEqual([]);
  });
});
