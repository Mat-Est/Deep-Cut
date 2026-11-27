/**
 * The saved AI connection (which provider, which model, which key).
 *
 * Stored on the user's computer only (Spicetify's LocalStorage). The key is
 * never logged and only ever sent to the chosen provider.
 */
import { DEFAULT_CLAUDE_MODEL } from "../providers/models";

export type ProviderId = "gemini" | "anthropic";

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

const STORAGE_KEY = "deep-cut:connection";

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export function loadConnection(storage: KeyValueStorage): Connection | null {
  const raw = storage.get(STORAGE_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Connection>;
    if ((data.provider !== "gemini" && data.provider !== "anthropic") || !nonEmpty(data.apiKey)) {
      return null;
    }
    const fallbackModel = data.provider === "anthropic" ? DEFAULT_CLAUDE_MODEL : null;
    const model = nonEmpty(data.model) ? data.model : fallbackModel;
    if (!model) return null; // a Gemini connection must name its model
    return {
      provider: data.provider,
      apiKey: data.apiKey,
      model,
      modelLabel: nonEmpty(data.modelLabel) ? data.modelLabel : model,
    };
  } catch {
    return null; // corrupted value: behave as "not connected"
  }
}

export function saveConnection(storage: KeyValueStorage, connection: Connection): void {
  storage.set(STORAGE_KEY, JSON.stringify(connection));
}

/** "Disconnect my AI": forget everything. */
export function clearConnection(storage: KeyValueStorage): void {
  storage.remove(STORAGE_KEY);
}

/** Show only the start and end of the key, e.g. "AQ.Ab8R…a1B2". */
export function maskKey(key: string): string {
  return key.length <= 12 ? "••••" : `${key.slice(0, 7)}…${key.slice(-4)}`;
}
