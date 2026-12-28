/**
 * Crowded-hit falloff per volley (rootShotId) and per-cast Glacial Pincer clap falloff.
 *
 * All counters live on `EngineWorldState` and are cleared by `clearWorldPools` so they never leak
 * across fights when `nextRootShotId` restarts at 1.
 */
import type { EngineWorldState } from '../engineState';

/** Hits a single volley may land on the same enemy at full power. */
export const VOLLEY_FULL_HITS = 12;
/** Power multiplier for hits beyond `VOLLEY_FULL_HITS` from the same volley on the same enemy. */
export const VOLLEY_CROWDED_MULT = 0.5;
/** Hits after which the rest deal even less. Only orbiting rings and endless ricochets get here. */
export const VOLLEY_SWARM_HITS = 24;
export const VOLLEY_SWARM_MULT = 0.25;
/** Seconds after a volley's last hit before its hit counts are pruned. */
export const VOLLEY_ENTRY_TTL_SEC = 6;
/** Power multiplier for additional Glacial Pincer claps from the same cast on the same enemy. */
export const PINCER_REPEAT_CLAP_MULT = 0.35;

export function getVolleyPower(
  world: EngineWorldState,
  rootShotId: number,
  enemyId: number,
  /** How many hits this one counts for. */
  weight = 1
): number {
  if (rootShotId <= 0) return 1;
  const now = world.totalTime;
  for (const [id, rec] of world.volleyHitCounts) {
    if (now - rec.lastHitAt >= VOLLEY_ENTRY_TTL_SEC) {
      world.volleyHitCounts.delete(id);
    }
  }
  let rec = world.volleyHitCounts.get(rootShotId);
  if (!rec) {
    rec = { lastHitAt: now, enemies: new Map<number, number>() };
    world.volleyHitCounts.set(rootShotId, rec);
  } else {
    rec.lastHitAt = now;
  }
  const hits = (rec.enemies.get(enemyId) ?? 0) + weight;
  rec.enemies.set(enemyId, hits);
  if (hits <= VOLLEY_FULL_HITS) return 1;
  return hits <= VOLLEY_SWARM_HITS ? VOLLEY_CROWDED_MULT : VOLLEY_SWARM_MULT;
}

export function getPincerClapPower(
  world: EngineWorldState,
  rootShotId: number,
  castId: number,
  enemyId: number
): number {
  const key = `${rootShotId}:${castId}:${enemyId}`;
  if (world.pincerClapHits.has(key)) return PINCER_REPEAT_CLAP_MULT;
  world.pincerClapHits.add(key);
  return 1;
}
