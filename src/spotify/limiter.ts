/**
 * Polite request scheduler for Spotify's API: at most 2 requests at a time,
 * at least 150 ms apart. We act on behalf of ONE user, never in bulk.
 */
export function createLimiter(concurrency = 2, spacingMs = 150) {
  let active = 0;
  let lastStart = 0;
  const queue: (() => void)[] = [];

  const next = () => {
    if (active >= concurrency) return;
    const run = queue.shift();
    if (!run) return;
    const wait = Math.max(0, lastStart + spacingMs - Date.now());
    active++;
    setTimeout(() => {
      lastStart = Date.now();
      run();
    }, wait);
  };

  return function schedule<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        task()
          .then(resolve, reject)
          .finally(() => {
            active--;
            next();
          });
      });
      next();
    });
  };
}
