/**
 * Where the journal is kept: IndexedDB, on the user's computer only.
 * (localStorage would fill up: Spotify uses it heavily and it's ~5 MB.)
 */
import type { Play } from "./types";

export interface JournalStore {
  add(play: Play): Promise<void>;
  /** Every play, oldest first. */
  all(): Promise<Play[]>;
  clear(): Promise<void>;
}

/** In-memory store, for tests and as a fallback if IndexedDB is unavailable. */
export function memoryStore(initial: Play[] = []): JournalStore {
  const plays = [...initial];
  return {
    add: async (play) => void plays.push(play),
    all: async () => [...plays].sort((a, b) => a.playedAt - b.playedAt),
    clear: async () => void plays.splice(0),
  };
}

const DB_NAME = "deep-cut";
const STORE = "plays";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  action: (s: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function indexedDbStore(): JournalStore {
  const db = open();
  return {
    add: async (play) => void (await run(await db, "readwrite", (s) => s.add(play))),
    all: async () =>
      ((await run(await db, "readonly", (s) => s.getAll())) as Play[]).sort(
        (a, b) => a.playedAt - b.playedAt,
      ),
    clear: async () => void (await run(await db, "readwrite", (s) => s.clear())),
  };
}

/** localStorage store: smaller, kept for the most recent `max` plays. */
export function localStorageStore(key = "deep-cut:journal", max = 5000): JournalStore {
  const read = (): Play[] => {
    const raw = window.localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as Play[]) : [];
  };
  const write = (plays: Play[]) =>
    window.localStorage.setItem(key, JSON.stringify(plays.slice(-max)));
  return {
    add: async (play) => write([...read(), play]),
    all: async () => read().sort((a, b) => a.playedAt - b.playedAt),
    clear: async () => window.localStorage.removeItem(key),
  };
}

/**
 * IndexedDB if the browser allows it, else localStorage, else memory: the
 * journal must never break the extension. `onBackend` reports the choice.
 */
export function resilientStore(onBackend: (name: string) => void = () => {}): JournalStore {
  const candidates: [string, () => JournalStore][] = [
    ["IndexedDB", indexedDbStore],
    ["localStorage", () => localStorageStore()],
  ];
  const ready = (async () => {
    for (const [name, create] of candidates) {
      try {
        const store = create();
        await store.all(); // throws if the backend is unavailable
        onBackend(name);
        return store;
      } catch {
        // try the next backend
      }
    }
    onBackend("memory");
    return memoryStore();
  })();
  return {
    add: async (play) => (await ready).add(play),
    all: async () => (await ready).all(),
    clear: async () => (await ready).clear(),
  };
}
