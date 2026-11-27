import { describe, expect, it } from "vitest";
import { normalize, pickBestMatch, toFoundTrack } from "../src/spotify/matching";

const item = (name: string, artists: string[], uri = `spotify:track:${name}`) => ({
  uri,
  name,
  artists: artists.map((a) => ({ name: a })),
  album: {
    name: "Album",
    images: [
      { url: "big", width: 640 },
      { url: "small", width: 64 },
    ],
  },
});

describe("normalize", () => {
  it("drops accents, punctuation and version suffixes", () => {
    expect(normalize("Coma White - Remastered 2011")).toBe("coma white");
    expect(normalize("Déjà Vu (feat. X)")).toBe("deja vu");
    expect(normalize("Rock & Roll")).toBe("rock and roll");
  });
});

describe("pickBestMatch", () => {
  const wanted = { artist: "Marilyn Manson", title: "Coma White" };

  it("accepts the right track, even remastered", () => {
    const best = pickBestMatch(
      [item("Coma Black", ["Marilyn Manson"]), item("Coma White - Remastered", ["Marilyn Manson"])],
      wanted,
    );
    expect(best?.name).toBe("Coma White - Remastered");
  });

  it("rejects a same-title track by another artist (covers)", () => {
    expect(pickBestMatch([item("Coma White", ["Some Cover Band"])], wanted)).toBeNull();
  });

  it("rejects a different song by the right artist (no invented tracks)", () => {
    expect(pickBestMatch([item("The Beautiful People", ["Marilyn Manson"])], wanted)).toBeNull();
  });

  it("matches artists with or without 'The' and in features", () => {
    const best = pickBestMatch([item("Hurt", ["Johnny Cash", "The Nine Inch Nails"])], {
      artist: "Nine Inch Nails",
      title: "Hurt",
    });
    expect(best).not.toBeNull();
  });
});

describe("toFoundTrack", () => {
  it("keeps a small cover and joins artists", () => {
    expect(toFoundTrack(item("Hurt", ["Johnny Cash", "NIN"]))).toMatchObject({
      title: "Hurt",
      artists: "Johnny Cash, NIN",
      imageUrl: "small",
    });
  });
});
