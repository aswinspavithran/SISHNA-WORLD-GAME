/**
 * Local replacement for `@pillowfort/web-kit/platform`.
 *
 * Persisted game state lives in localStorage under the save key. The upstream
 * package (not on npm) did the same thing plus optional cloud sync, which this
 * game does not use.
 */

const memoryStore = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeRaw(key: string, value: string): void {
  memoryStore.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage full or blocked: keep the in-memory copy */
  }
}

export async function loadState<T>(key: string, fallback: T): Promise<T> {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    console.warn(`[platform] Discarding unreadable save data for "${key}"`);
    return fallback;
  }
}

export async function saveState<T>(key: string, value: T): Promise<void> {
  try {
    writeRaw(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[platform] Could not save "${key}"`, err);
  }
}

export interface AutoSaveOptions {
  intervalMs?: number;
}

/**
 * Periodically write the result of `collect()` into storage. Returns a stop
 * function so tests or hot reloads can clear the timer.
 */
export function registerAutoSave(
  collect: () => Record<string, unknown>,
  options: AutoSaveOptions = {},
): () => void {
  const interval = Math.max(1000, options.intervalMs ?? 15000);
  const timer = window.setInterval(() => {
    try {
      const snapshot = collect();
      void Promise.all(
        Object.entries(snapshot).map(([key, value]) => saveState(key, value)),
      );
    } catch (err) {
      console.warn('[platform] Auto-save failed', err);
    }
  }, interval);

  return () => window.clearInterval(timer);
}
