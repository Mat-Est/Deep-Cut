/**
 * Open/closed state of the Deep Cut drawer, shared between the top-bar orb
 * (plain DOM, created by Spicetify) and the React drawer.
 * A tiny observable store: no dependency, easy to unit-test.
 */
type Listener = (isOpen: boolean) => void;

export interface DrawerStore {
  isOpen: () => boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** Returns an unsubscribe function. */
  subscribe: (listener: Listener) => () => void;
}

export function createDrawerStore(initiallyOpen = false): DrawerStore {
  let open = initiallyOpen;
  const listeners = new Set<Listener>();

  const set = (next: boolean) => {
    if (next === open) return;
    open = next;
    listeners.forEach((listener) => listener(open));
  };

  return {
    isOpen: () => open,
    open: () => set(true),
    close: () => set(false),
    toggle: () => set(!open),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The single store used by the extension. */
export const drawer = createDrawerStore();
