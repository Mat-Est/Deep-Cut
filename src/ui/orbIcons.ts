/**
 * Icons the orb can take. 8-bit ones are drawn as 16×16 pixel grids ("#" =
 * filled) and turned into SVG rectangles; everything uses `currentColor`, so
 * the chosen color applies. Each icon has a "figure" group that the CSS
 * animates (bounce for pixel art, spin for the vinyl, pulse for the orb).
 */

export type OrbIconId = "orb" | "cat" | "note" | "heart" | "vinyl";

/** Pixel grid → SVG: each horizontal run of "#" becomes one rectangle. */
export function pixelsToSvg(rows: readonly string[]): string {
  const rects: string[] = [];
  rows.forEach((row, y) => {
    let start = -1;
    for (let x = 0; x <= row.length; x++) {
      const filled = row[x] === "#";
      if (filled && start === -1) start = x;
      if (!filled && start !== -1) {
        rects.push(`<rect x="${start}" y="${y}" width="${x - start}" height="1"/>`);
        start = -1;
      }
    }
  });
  return rects.join("");
}

const svg = (body: string, figureClass = "dc-orb-figure") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><g class="${figureClass}">${body}</g></svg>`;
const pixelSvg = (rows: readonly string[]) =>
  svg(pixelsToSvg(rows)).replace("<svg ", '<svg shape-rendering="crispEdges" ');

export const CAT = [
  "................",
  "..##........##..",
  "..###......###..",
  "..####....####..",
  "..############..",
  ".##############.",
  ".###..####..###.",
  ".###..####..###.",
  ".##############.",
  ".######..######.",
  ".#####.##.#####.",
  "..############..",
  "...##########...",
  "....########....",
  "................",
  "................",
];

const NOTE = [
  "................",
  ".......##.......",
  ".......####.....",
  ".......##.##....",
  ".......##..##...",
  ".......##...#...",
  ".......##...#...",
  ".......##..#....",
  ".......##.......",
  ".......##.......",
  "...######.......",
  "..#######.......",
  "..#######.......",
  "...#####........",
  "................",
  "................",
];

const HEART = [
  "................",
  "................",
  "...###....###...",
  "..#####..#####..",
  ".##############.",
  ".##############.",
  ".##############.",
  "..############..",
  "...##########...",
  "....########....",
  ".....######.....",
  "......####......",
  ".......##.......",
  "................",
  "................",
  "................",
];

const ORB = svg(
  '<circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z"/>',
);

const VINYL = svg(
  '<circle cx="8" cy="8" r="7.25"/><circle cx="8" cy="8" r="5.25" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".5"/><circle cx="8" cy="8" r="3.75" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".5"/><circle cx="8" cy="8" r="2.25" fill="#000" fill-opacity=".45"/><circle cx="8" cy="8" r=".75" fill="#fff"/><path d="M8 1.5a6.5 6.5 0 0 1 5.6 3.2" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".75"/>',
  "dc-orb-figure dc-orb-figure--spin",
);

export interface OrbIcon {
  id: OrbIconId;
  /** i18n key of the name shown in the customize panel. */
  labelKey:
    "look.icon.orb" | "look.icon.cat" | "look.icon.note" | "look.icon.heart" | "look.icon.vinyl";
  svg: string;
}

export const ORB_ICONS: readonly OrbIcon[] = [
  { id: "orb", labelKey: "look.icon.orb", svg: ORB },
  { id: "cat", labelKey: "look.icon.cat", svg: pixelSvg(CAT) },
  { id: "note", labelKey: "look.icon.note", svg: pixelSvg(NOTE) },
  { id: "heart", labelKey: "look.icon.heart", svg: pixelSvg(HEART) },
  { id: "vinyl", labelKey: "look.icon.vinyl", svg: VINYL },
];

export const iconSvg = (id: OrbIconId): string => ORB_ICONS.find((i) => i.id === id)?.svg ?? ORB;
