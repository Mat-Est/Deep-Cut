/**
 * Claude models offered in the connect panel. Model IDs come from Anthropic's
 * current model list (checked 2026-11). Opus 5.5 is the default.
 */
export interface ModelOption {
  id: string;
  label: string;
  /** i18n key of the short description shown under the name. */
  hintKey: "model.opus.hint" | "model.sonnet.hint" | "model.haiku.hint";
}

export const CLAUDE_MODELS: readonly ModelOption[] = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", hintKey: "model.opus.hint" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", hintKey: "model.sonnet.hint" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", hintKey: "model.haiku.hint" },
];

export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";

/**
 * Models that accept the server-side `fallbacks` parameter (re-run elsewhere
 * after a safety decline). Haiku 5.5 does not.
 */
const SERVER_FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

export function supportsServerFallback(model: string): boolean {
  return SERVER_FALLBACK_MODELS.has(model);
}
