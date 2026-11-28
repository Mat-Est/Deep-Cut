import { describe, expect, it } from "vitest";
import {
  isWritingTrackBlock,
  parseLine,
  parseTrackBlock,
  stripTrackBlock,
} from "../src/agent/trackBlock";

const answer = `Voici des pépites méconnues :

\`\`\`tracks
Marilyn Manson — Coma White
- Marilyn Manson – "Man That You Fear"
2. Nine Inch Nails - Hurt
not a track line
Marilyn Manson — Coma White
\`\`\`

Bonne écoute !`;

describe("track block", () => {
  it("parses lines with any dash, bullets, numbers and quotes, without duplicates", () => {
    expect(parseTrackBlock(answer)).toEqual([
      { artist: "Marilyn Manson", title: "Coma White" },
      { artist: "Marilyn Manson", title: "Man That You Fear" },
      { artist: "Nine Inch Nails", title: "Hurt" },
    ]);
  });

  it("hides the block from the displayed text", () => {
    expect(stripTrackBlock(answer)).toBe("Voici des pépites méconnues :\n\nBonne écoute !");
  });

  it("hides a block that is still streaming", () => {
    const partial = "Voici :\n\n```tracks\nSlowdive — Ali";
    expect(stripTrackBlock(partial)).toBe("Voici :");
    expect(isWritingTrackBlock(partial)).toBe(true);
    expect(isWritingTrackBlock(answer)).toBe(false);
    expect(parseTrackBlock(partial)).toEqual([{ artist: "Slowdive", title: "Ali" }]);
  });

  it("keeps hyphenated names intact when an em dash is used", () => {
    expect(parseLine("Jay-Z — Run This Town")).toEqual({ artist: "Jay-Z", title: "Run This Town" });
  });

  it("returns nothing when there is no block", () => {
    expect(parseTrackBlock("Écoute Slowdive — Alison !")).toEqual([]);
  });

  it("caps the number of suggestions", () => {
    const many =
      "```tracks\n" + Array.from({ length: 40 }, (_, i) => `A${i} — T${i}`).join("\n") + "\n```";
    expect(parseTrackBlock(many)).toHaveLength(30);
  });
});

describe("playlist name", () => {
  const answer =
    "Voici :\n\n```tracks\nplaylist: Nuits industrielles\nNine Inch Nails — Hurt\nMinistry — Jesus Built My Hotrod\n```";

  it("reads the name the AI suggested and doesn't treat it as a track", async () => {
    const { parsePlaylistName, parseTrackBlock } = await import("../src/agent/trackBlock");
    expect(parsePlaylistName(answer)).toBe("Nuits industrielles");
    expect(parseTrackBlock(answer)).toEqual([
      { artist: "Nine Inch Nails", title: "Hurt" },
      { artist: "Ministry", title: "Jesus Built My Hotrod" },
    ]);
    expect(parsePlaylistName("```tracks\nA — B\n```")).toBeNull();
  });
});
