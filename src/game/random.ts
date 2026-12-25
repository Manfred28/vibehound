/** Picks up to `count` different items, every item equally likely (`sort` with a random comparator is not). */
export function sampleWithoutRepeats<T>(
  items: readonly T[],
  count: number,
  rng: () => number = Math.random
): T[] {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i += 1) {
    const j = i + Math.floor(rng() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}
