/**
 * Damage per second of a burn or acid after another hit. Most guns leave only their strongest hit behind
 * (`stackMax` 1). A gun with more adds its hits up, to at most `stackMax` times one hit.
 */
export function stackDot(current: number, hit: number, stackMax: number): number {
  return Math.max(current, Math.min(current + hit, hit * stackMax));
}
