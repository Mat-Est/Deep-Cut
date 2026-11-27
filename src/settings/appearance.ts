/**
 * How the orb looks: icon, color and animation. Saved locally, applied live.
 */
import type { KeyValueStorage } from "../auth/connection";
import type { OrbIconId } from "../ui/orbIcons";

export type OrbAnimation = "none" | "pulse" | "music";

export interface Appearance {
  icon: OrbIconId;
  /** CSS color, or null to follow the Spotify theme. */
  color: string | null;
  /** none = still; pulse = always; music = only while music plays. */
  animation: OrbAnimation;
}

export const DEFAULT_APPEARANCE: Appearance = { icon: "orb", color: null, animation: "pulse" };

const KEY = "deep-cut:appearance";
const ICONS: readonly OrbIconId[] = ["orb", "cat", "note", "heart", "vinyl"];
const ANIMATIONS: readonly OrbAnimation[] = ["none", "pulse", "music"];
/** #rgb or #rrggbb only: the value ends up in a style attribute. */
const isHexColor = (v: unknown): v is string =>
  typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);

export function loadAppearance(storage: KeyValueStorage): Appearance {
  try {
    const raw = storage.get(KEY);
    const data = raw ? (JSON.parse(raw) as Partial<Appearance>) : {};
    return {
      icon: ICONS.includes(data.icon as OrbIconId)
        ? (data.icon as OrbIconId)
        : DEFAULT_APPEARANCE.icon,
      color: isHexColor(data.color) ? data.color : null,
      animation: ANIMATIONS.includes(data.animation as OrbAnimation)
        ? (data.animation as OrbAnimation)
        : DEFAULT_APPEARANCE.animation,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(storage: KeyValueStorage, appearance: Appearance): void {
  storage.set(KEY, JSON.stringify(appearance));
}

/** Tiny observable so the orb (plain DOM) follows changes made in React. */
type Listener = (appearance: Appearance) => void;
const listeners = new Set<Listener>();
let current: Appearance = { ...DEFAULT_APPEARANCE };

export const appearanceStore = {
  get: () => current,
  set(next: Appearance) {
    current = next;
    listeners.forEach((l) => l(next));
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
