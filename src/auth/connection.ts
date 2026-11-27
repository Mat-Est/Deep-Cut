/**
 * The saved AI connections: which providers, models and keys.
 *
 * Several connections can be saved, in order: the first is the main AI, the
 * next ones are free backups used automatically when it is slow, saturated or
 * out of quota (see providers/index.ts).
 *
 * Stored on the user's computer only (Spicetify's LocalStorage). Keys are never
 * logged and only ever sent to their own provider.
 */
import { DEFAULT_CLAUDE_MODEL } from "../providers/models";

export type ProviderId = "gemini" | "groq" | "anthropic";

export interface Connection {
  provider: ProviderId;
  model: string;
  /** Human-readable model name shown in the footer. */
  modelLabel: string;
  apiKey: string;
}

/** Minimal storage contract, so tests can pass an in-memory fake. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

const STORAGE_KEY = "deep-cut:connections";
/** v0.2–v0.5 stored a single connection under this key. */
const LEGACY_KEY = "deep-cut:connection";

const PROVIDERS: readonly ProviderId[] = ["gemini", "groq", "anthropic"];
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** Validate one stored connection; null if unusable. */
function parseConnection(data: unknown): Connection | null {
  const c = data as Partial<Connection> | null;
  if (!c || !PROVIDERS.includes(c.provider as ProviderId) || !nonEmpty(c.apiKey)) return null;
  const provider = c.provider as ProviderId;
  const model = nonEmpty(c.model)
    ? c.model
    : provider === "anthropic"
      ? DEFAULT_CLAUDE_MODEL
      : null;
  if (!model) return null; // Gemini/Groq connections must name their model
  return {
    provider,
    apiKey: c.apiKey,
    model,
    modelLabel: nonEmpty(c.modelLabel) ? c.modelLabel : model,
  };
}

export function loadConnections(storage: KeyValueStorage): Connection[] {
  try {
    const raw = storage.get(STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw) as unknown[];
      if (Array.isArray(list)) {
        return list.map(parseConnection).filter((c): c is Connection => c !== null);
      }
    }
    const legacy = storage.get(LEGACY_KEY);
    const one = legacy ? parseConnection(JSON.parse(legacy)) : null;
    return one ? [one] : [];
  } catch {
    return []; // corrupted value: behave as "not connected"
  }
}

export function saveConnections(storage: KeyValueStorage, connections: readonly Connection[]) {
  storage.set(STORAGE_KEY, JSON.stringify(connections));
  storage.remove(LEGACY_KEY);
}

/** "Disconnect my AI": forget every key. */
export function clearConnections(storage: KeyValueStorage): void {
  storage.remove(STORAGE_KEY);
  storage.remove(LEGACY_KEY);
}

/** Show only the start and end of a key, e.g. "AQ.Ab8R…a1B2". */
export function maskKey(key: string): string {
  return key.length <= 12 ? "••••" : `${key.slice(0, 7)}…${key.slice(-4)}`;
}

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  gemini: "Gemini",
  groq: "Groq",
  anthropic: "Claude",
};
