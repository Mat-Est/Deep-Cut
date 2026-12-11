import { describe, expect, it } from "vitest";
import { buildProfileText } from "../src/agent/profile";
import { getSystemPrompt } from "../src/agent/systemPrompt";
import { DAY_MS, summarize } from "../src/stats/summary";

const now = 400 * DAY_MS;
const plays = [
  {
    uri: "spotify:track:1",
    title: "Alison",
    artists: ["Slowdive"],
    album: "",
    playedAt: now - DAY_MS,
    listenedMs: 240_000,
  },
];
const base = {
  journalSince: now - DAY_MS,
  month: summarize(plays, { days: 30, now }),
  allTime: summarize(plays, { days: null, now }),
  spotifyTops: null,
  nowPlaying: { uri: "spotify:track:2", title: "Roads", artists: ["Portishead"], album: "Dummy" },
  knownArtists: ["Slowdive", "Portishead"],
  daily: [],
  hours: [],
};

describe("listening profile", () => {
  it("states computed numbers, now playing and known artists", () => {
    const text = buildProfileText(base, "fr");
    expect(text).toContain("En cours d'écoute : Portishead — Roads");
    expect(text).toContain("1 écoutes, 4 min, 1 artistes");
    expect(text).toContain("Slowdive (1)");
    expect(text).toContain(
      "Artistes que l'utilisateur connaît déjà (bibliothèque + écoutes) : Slowdive, Portishead",
    );
  });

  it("includes Spotify's own tops when available", () => {
    const text = buildProfileText(
      { ...base, spotifyTops: { artists: ["Björk"], tracks: [] } },
      "en",
    );
    expect(text).toContain("Top artists according to Spotify (≈4 weeks): Björk");
  });

  it("is empty when nothing is known", () => {
    const empty = { ...base, journalSince: null, nowPlaying: null, knownArtists: [] };
    expect(buildProfileText(empty, "fr")).toBe("");
  });

  it("tells the model whether data exists", () => {
    expect(getSystemPrompt("fr", "")).toContain("Tu n'as pas encore de données d'écoute");
    const withData = getSystemPrompt("fr", "Top: X");
    expect(withData).toContain("ne les recompte pas");
    expect(withData).toContain("Top: X");
  });
});
