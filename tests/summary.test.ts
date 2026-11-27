import { describe, expect, it } from "vitest";
import type { Play } from "../src/journal/types";
import { DAY_MS, artistKey, diversityOf, knownArtists, summarize } from "../src/stats/summary";

const NOW = 100 * DAY_MS;
let n = 0;
const play = (artist: string, title: string, daysAgo: number, minutes = 3): Play => ({
  uri: `spotify:track:${title.toLowerCase()}`,
  title,
  artists: [artist],
  album: "",
  playedAt: NOW - daysAgo * DAY_MS + n++,
  listenedMs: minutes * 60_000,
});

const plays = [
  play("Radiohead", "Reckoner", 60),
  play("Radiohead", "Reckoner", 10),
  play("Radiohead", "Nude", 5),
  play("Portishead", "Roads", 3),
  play("Slowdive", "Alison", 2),
  play("radiohead", "Reckoner", 1),
];

describe("summarize", () => {
  const month = summarize(plays, { days: 30, now: NOW });

  it("ranks artists and tracks over the period", () => {
    expect(month.plays).toBe(5);
    expect(month.minutes).toBe(15);
    expect(month.topArtists[0]).toEqual({ name: "Radiohead", plays: 3, minutes: 9 });
    expect(month.topTracks[0]).toMatchObject({ title: "Reckoner", plays: 2 });
    expect(month.uniqueArtists).toBe(3);
  });

  it("measures discovery: artists first heard during the period", () => {
    // Radiohead was already heard 60 days ago; Portishead and Slowdive are new.
    expect(month.newArtistsShare).toBe(0.67);
  });

  it("covers the whole journal when days is null", () => {
    expect(summarize(plays, { days: null, now: NOW }).plays).toBe(6);
  });

  it("handles an empty journal", () => {
    expect(summarize([], { days: 30, now: NOW })).toMatchObject({
      plays: 0,
      topArtists: [],
      diversity: 0,
      newArtistsShare: 0,
    });
  });
});

describe("diversityOf", () => {
  it("is 0 for one artist and 1 for a perfectly even spread", () => {
    expect(diversityOf([10])).toBe(0);
    expect(diversityOf([5, 5, 5])).toBeCloseTo(1);
    expect(diversityOf([9, 1])).toBeLessThan(0.5);
  });
});

describe("knownArtists", () => {
  it("merges library and plays without duplicates (case, accents, 'The')", () => {
    expect(artistKey("The Beatles")).toBe(artistKey("beatles"));
    expect(knownArtists(plays, ["RADIOHEAD", "Beyoncé", "The Cure"])).toEqual([
      "RADIOHEAD",
      "Beyoncé",
      "The Cure",
      "Portishead",
      "Slowdive",
    ]);
  });
});
