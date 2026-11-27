/**
 * The saved AI connection (which provider, which model, which key).
 *
 * Stored on the user's computer only (Spicetify's LocalStorage). The key is
 * never logged and only ever sent to the chosen provider.
 */
import { DEFAULT_CLAUDE_MODEL } from "../providers/models";

export interface Connection {
  provider: "anthropic";
  model: string;
  apiKey: string;
}

/** Minimal storage contract, so tests can pass an in-memory fake. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

const STORAGE_KEY = "deep-cut:connection";

export function loadConnection(storage: KeyValueStorage): Connection | null {
  const raw = storage.get(STORAGE_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Connection>;
    if (data.provider !== "anthropic" || typeof data.apiKey !== "string" || !data.apiKey) {
      return null;
    }
    return {
      provider: "anthropic",
      apiKey: data.apiKey,
      model: typeof data.model === "string" && data.model ? data.model : DEFAULT_CLAUDE_MODEL,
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

/** Show "sk-ant-…a1B2" instead of the full key. */
export function maskKey(key: string): string {
  return key.length <= 12 ? "••••" : `${key.slice(0, 7)}…${key.slice(-4)}`;
}
