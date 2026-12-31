/**
 * Twin Mainspring, the Clockwork Dachshund's starter relic (docs/RELIC_RULES.md, decision 0066).
 *
 * Clockwork Mines blow up twice and Gravity Vortices open twice. The second one is half as strong,
 * fires no links and never makes a third. A mine's second blast is secondary damage (ORD-R12).
 */
import {
  spawnBlastRing,
  spawnExplosionParticles,
  type EnemyUnit,
  type EngineWorldState,
  type VortexZone,
} from '../engineState';
import { dealEnemyDamage } from '../ordnance/enemyDamage';

export const SECOND_ZONE_SHARE = 0.5;
export const MINE_ECHO_DELAY_SEC = 0.45;
/** Share of an enemy's own radius that counts toward being inside, as for the mine itself. */
const MINE_REACH = 0.48;
/** More than any barrel keeps waiting at once; past it the extra second blasts are dropped. */
const MAX_MINE_ECHOES = 24;

export interface MineEcho {
  x: number;
  y: number;
  radius: number;
  damage: number;
  left: number;
}

/** Called where a Clockwork Mine went off. */
export function queueMineEcho(
  world: EngineWorldState,
  x: number,
  y: number,
  radius: number,
  damage: number
): void {
  if (!world.ownedRelicIds.has('twin_mainspring') || world.mineEchoes.length >= MAX_MINE_ECHOES) return;
  world.mineEchoes.push({
    x,
    y,
    radius,
    damage: Math.max(1, Math.round(damage * SECOND_ZONE_SHARE)),
    left: MINE_ECHO_DELAY_SEC,
  });
}

export function tickMineEchoes(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (world.mineEchoes.length === 0) return;
  const due: MineEcho[] = [];
  world.mineEchoes = world.mineEchoes.filter((echo) => {
    echo.left -= dt;
    if (echo.left > 0) return true;
    due.push(echo);
    return false;
  });
  for (const { x, y, radius, damage } of due) {
    for (const e of world.enemies) {
      if (e.hp <= 0 || e.pendingRemoval) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 > (radius + e.radius * MINE_REACH) ** 2) continue;
      dealEnemyDamage(world, e, damage, 'clockwork_mine', 0, 'secondary');
      e.hitFlash = Math.max(e.hitFlash, 0.08);
      if (e.hp <= 0) onEnemyDeath(e);
    }
    spawnBlastRing(world, x, y, radius, '#C4B5FD', true, 'mine');
    spawnExplosionParticles(world, x, y, '#FBBF24', 7);
  }
}

/** Opens a vortex that has just closed once more, in the same place. Returns whether it did. */
export function reopenVortex(world: EngineWorldState, zone: VortexZone): boolean {
  if (!world.ownedRelicIds.has('twin_mainspring') || zone.active || zone.isSecond) return false;
  zone.active = true;
  zone.isSecond = true;
  zone.age = 0;
  zone.duration *= SECOND_ZONE_SHARE;
  zone.dps *= SECOND_ZONE_SHARE;
  zone.pullSpeed *= SECOND_ZONE_SHARE;
  zone.staticChainJumps = 0;
  spawnBlastRing(world, zone.x, zone.y, zone.radius * 0.88, '#C4B5FD', true, 'vortex');
  return true;
}
