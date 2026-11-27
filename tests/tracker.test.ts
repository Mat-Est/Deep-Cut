import { describe, expect, it } from "vitest";
import { PlayTracker, counts } from "../src/journal/tracker";
import type { Play, TrackInfo } from "../src/journal/types";

const track = (uri: string, durationMs = 200_000): TrackInfo => ({
  uri: `spotify:track:${uri}`,
  title: uri,
  artists: ["Artist"],
  album: "Album",
  durationMs,
});

function setup() {
  let now = 0;
  const plays: Play[] = [];
  const tracker = new PlayTracker(
    (p) => plays.push(p),
    () => now,
  );
  return { plays, tracker, at: (t: number) => (now = t) };
}

describe("PlayTracker", () => {
  it("records a track listened to for more than 30 s when the next one starts", () => {
    const { plays, tracker, at } = setup();
    tracker.update(track("a"), true);
    at(45_000);
    tracker.update(track("b"), true);
    expect(plays).toEqual([
      expect.objectContaining({ uri: "spotify:track:a", playedAt: 0, listenedMs: 45_000 }),
    ]);
  });

  it("ignores skips under 30 s", () => {
    const { plays, tracker, at } = setup();
    tracker.update(track("a"), true);
    at(10_000);
    tracker.update(track("b"), true);
    expect(plays).toEqual([]);
  });

  it("excludes pauses from the listening time", () => {
    const { plays, tracker, at } = setup();
    tracker.update(track("a"), true);
    at(20_000);
    tracker.update(track("a"), false); // pause after 20 s
    at(600_000);
    tracker.update(track("a"), true); // resume 10 min later
    at(615_000);
    tracker.update(track("b"), true);
    expect(plays[0]?.listenedMs).toBe(35_000);
  });

  it("counts the track playing when Spotify closes (flush)", () => {
    const { plays, tracker, at } = setup();
    tracker.update(track("a"), true);
    at(31_000);
    tracker.flush();
    expect(plays).toHaveLength(1);
  });

  it("uses half the length for very short tracks", () => {
    expect(counts(20_000, 40_000)).toBe(true);
    expect(counts(19_000, 40_000)).toBe(false);
    expect(counts(29_000)).toBe(false);
  });
});

describe("journal storage fallback", () => {
  it("falls back when IndexedDB is unavailable, and still records plays", async () => {
    const { resilientStore } = await import("../src/journal/store");
    // Vitest runs in Node: no indexedDB, no localStorage -> memory.
    const backends: string[] = [];
    const store = resilientStore((b) => backends.push(b));
    await store.add({
      uri: "spotify:track:a",
      title: "a",
      artists: ["A"],
      album: "",
      playedAt: 1,
      listenedMs: 40_000,
    });
    expect(await store.all()).toHaveLength(1);
    expect(backends).toEqual(["memory"]);
  });
});
