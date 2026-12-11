/**
 * Charts in answers. The AI never gives numbers for a chart: it only names
 * one (```chart top-artists-30```) and the code draws it from real data.
 */
export const CHART_IDS = [
  "top-artists-30",
  "top-artists-all",
  "top-tracks-30",
  "listening-14d",
  "hours-30",
] as const;
export type ChartId = (typeof CHART_IDS)[number];

const BLOCK = /```chart[ \t]*([\w-]*)[ \t]*(?:```|\n[^`]*?(?:```|$)|$)/g;

/** Known chart ids requested in the answer, in order, without duplicates. */
export function parseCharts(text: string): ChartId[] {
  const ids = [...text.matchAll(BLOCK)].map((m) => m[1] ?? "");
  return [...new Set(ids)].filter((id): id is ChartId =>
    (CHART_IDS as readonly string[]).includes(id),
  );
}

/** The answer without chart blocks (also while one is streaming). */
export function stripCharts(text: string): string {
  return text
    .replace(BLOCK, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
