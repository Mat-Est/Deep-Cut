/**
 * Diagnostic traces in Spotify's DevTools console ("[Deep Cut] ...").
 * NEVER pass keys or message contents here: only model names, timings, sizes.
 */
export function trace(message: string, ...details: unknown[]): void {
  console.info(`[Deep Cut] ${message}`, ...details);
}
