import { describe, expect, it } from "vitest";
import { parseCharts, stripCharts } from "../src/agent/chartBlock";
import type { Play } from "../src/journal/types";
import { dailyMinutes, playsByHour } from "../src/stats/summary";

describe("chart blocks", () => {
  const answer =
    "Ton mois :\n\n```chart top-artists-30\n```\n\nEt tes heures :\n```chart hours-30```\n```chart made-up```";
  it("keeps only known chart ids and hides the blocks", () => {
    expect(parseCharts(answer)).toEqual(["top-artists-30", "hours-30"]);
    expect(stripCharts(answer)).toBe("Ton mois :\n\nEt tes heures :");
    expect(stripCharts("Voici :\n```chart top-ar")).toBe("Voici :");
  });
});

describe("time stats", () => {
  const now = new Date(2026, 11, 10, 23, 0).getTime();
  const play = (daysAgo: number, hour: number, minutes: number): Play => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, 0, 0, 0);
    return {
      uri: "spotify:track:x",
      title: "x",
      artists: ["A"],
      album: "",
      playedAt: d.getTime(),
      listenedMs: minutes * 60000,
    };
  };
  const plays = [play(0, 9, 3), play(0, 21, 4), play(2, 9, 5), play(40, 9, 9)];

  it("sums minutes per day, empty days included", () => {
    const days = dailyMinutes(plays, now, 3);
    expect(days.map((d) => d.minutes)).toEqual([5, 0, 7]);
    expect(days[2]?.day).toBe("2026-12-10");
  });

  it("counts plays per hour over the period", () => {
    const hours = playsByHour(plays, now, 30);
    expect(hours[9]).toBe(2);
    expect(hours[21]).toBe(1);
    expect(hours.reduce((a, b) => a + b, 0)).toBe(3);
  });
});
