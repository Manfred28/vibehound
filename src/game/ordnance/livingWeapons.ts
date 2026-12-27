/**
 * Living Rare Weapons (Phase 8): Cryo-Spire, The Big One (`big_mine`), and Queen Wasp (`queen_wasp`).
 *
 * Shared rules:
 * - Only one instance of each rare weapon is active at a time; firing again feeds it.
 * - Each feed adds `damage * shots * relayPower`, batched over `0.12s` for clarity and FPS.
 * - Volley falloff does not apply to feeds (already summed).
 * - Tail Gun and Wing Guns never feed (`suppressTriggers`). Double-Stamped feeds twice.
 * - Never removes or redirects enemy bullets (ORD-R2).
 */

import {
  WORLD_H,
  WORLD_W,
  findNearestEnemy,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import type { TriggerBinding } from '../types';
import { applyRimeAndShatter } from './cryoStatus';
import { dealEnemyDamage } from './enemyDamage';
import { fireTriggerPayload } from './emitCast';
import type { ResolvedCast } from './castTypes';

export const LIVING_FEED_BATCH_SEC = 0.12;

export interface LivingCryoSpire {
  x: number;
  y: number;
  baseRadius: number;
  radiusBonus: number; // 0..0.80 (+80% cap)
  unfedSec: number;
  pendingDamage: number;
  batchTimer: number;
  rimeStacks: number;
  triggers: TriggerBinding[];
  buffedBulletSerials: Set<number>;
}

export interface LivingBigMine {
  x: number;
  y: number;
  radius: number; // 130..240
  baseDamage: number;
  storedDamage: number;
  feedCount: number; // max 12
  ageSec: number;
  unfedSec: number;
  armTimer: number; // > 0 once triggered within 84px, blows at 0
  armed: boolean;
  pendingDamage: number;
  batchTimer: number;
  triggers: TriggerBinding[];
  absorbedBulletSerials: Set<number>;
}

export interface LivingQueenWasp {
  x: number;
  y: number;
  angle: number;
  baseDamage: number;
  stingTimer: number; // 0.6s autonomous sting at 40%
  drones: number;
  maxDrones: number; // 6 base, 8 upgraded
  sinceKillSec: number; // 1 drone leaves every 8s without a kill
  pendingDamage: number;
  batchTimer: number;
  triggers: TriggerBinding[];
}

export interface LivingWeaponsState {
  cryoSpire: LivingCryoSpire | null;
  bigMine: LivingBigMine | null;
  queenWasp: LivingQueenWasp | null;
}

export function createLivingWeaponsState(): LivingWeaponsState {
  return { cryoSpire: null, bigMine: null, queenWasp: null };
}

export function clearLivingWeapons(state: LivingWeaponsState): void {
  state.cryoSpire = null;
  state.bigMine = null;
  state.queenWasp = null;
}

export function isLivingWeaponArchetype(id: string): boolean {
  return id === 'cryo_spire' || id === 'big_mine' || id === 'queen_wasp';
}

function clampArena(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(48, Math.min(WORLD_W - 48, x)),
    y: Math.max(48, Math.min(WORLD_H - 48, y)),
  };
}

/**
 * Hands a cast of a rare living weapon over to `world.livingWeapons` instead of spawning bullets.
 * Returns true if handled.
 */
export function feedLivingWeapon(
  world: EngineWorldState,
  cast: ResolvedCast
): boolean {
  const { node, originX, originY, baseAngle, requested, conditionalDmgMult, effectiveTriggers } = cast;
  if (!isLivingWeaponArchetype(node.archetypeId)) return false;

  // Tail Gun and Wing Guns suppress triggers and never feed living weapons.
  if (effectiveTriggers.length === 0 && node.triggers.length > 0) return true;

  const feedDamage = Math.max(1, node.damage * Math.max(1, requested) * conditionalDmgMult);
  const aimDist = 210;
  const targetPos = clampArena(
    originX + Math.cos(baseAngle) * aimDist,
    originY + Math.sin(baseAngle) * aimDist
  );

  if (node.archetypeId === 'cryo_spire') {
    const existing = world.livingWeapons.cryoSpire;
    if (!existing) {
      world.livingWeapons.cryoSpire = {
        x: targetPos.x,
        y: targetPos.y,
        baseRadius: 115,
        radiusBonus: 0,
        unfedSec: 0,
        pendingDamage: feedDamage,
        batchTimer: 0, // pulse immediately on plant
        rimeStacks: Math.max(1, node.appliesRime),
        triggers: effectiveTriggers,
        buffedBulletSerials: new Set<number>(),
      };
      spawnBlastRing(world, targetPos.x, targetPos.y, 115, '#38BDF8', true);
    } else {
      const curRadius = existing.baseRadius * (1 + existing.radiusBonus);
      const dist = Math.hypot(targetPos.x - existing.x, targetPos.y - existing.y);
      if (dist > curRadius * 1.5) {
        existing.x = targetPos.x;
        existing.y = targetPos.y;
      }
      existing.radiusBonus = Math.min(0.8, existing.radiusBonus + 0.06);
      existing.unfedSec = 0;
      existing.pendingDamage += feedDamage;
      existing.rimeStacks = Math.max(existing.rimeStacks, node.appliesRime);
      existing.triggers = effectiveTriggers;
      if (existing.batchTimer <= 0) existing.batchTimer = LIVING_FEED_BATCH_SEC;
    }
    return true;
  }

  if (node.archetypeId === 'big_mine') {
    const existing = world.livingWeapons.bigMine;
    if (!existing) {
      world.livingWeapons.bigMine = {
        x: targetPos.x,
        y: targetPos.y,
        radius: 130,
        baseDamage: feedDamage,
        storedDamage: feedDamage,
        feedCount: 1,
        ageSec: 0,
        unfedSec: 0,
        armTimer: 0,
        armed: false,
        pendingDamage: 0,
        batchTimer: 0,
        triggers: effectiveTriggers,
        absorbedBulletSerials: new Set<number>(),
      };
      spawnBlastRing(world, targetPos.x, targetPos.y, 64, '#F59E0B', true);
    } else {
      existing.unfedSec = 0;
      existing.triggers = effectiveTriggers;
      if (existing.feedCount < 12) {
        existing.feedCount += 1;
        existing.pendingDamage += feedDamage;
        existing.radius = Math.min(240, existing.radius + 8);
        if (existing.batchTimer <= 0) existing.batchTimer = LIVING_FEED_BATCH_SEC;
      }
    }
    return true;
  }

  if (node.archetypeId === 'queen_wasp') {
    const existing = world.livingWeapons.queenWasp;
    const maxDrones = node.upgraded ? 8 : 6;
    if (!existing) {
      world.livingWeapons.queenWasp = {
        x: originX,
        y: originY,
        angle: baseAngle,
        baseDamage: node.damage * conditionalDmgMult,
        stingTimer: 0.6,
        drones: 0,
        maxDrones,
        sinceKillSec: 0,
        pendingDamage: feedDamage,
        batchTimer: 0, // dive immediately on first cast
        triggers: effectiveTriggers,
      };
    } else {
      existing.maxDrones = maxDrones;
      existing.baseDamage = Math.max(existing.baseDamage, node.damage * conditionalDmgMult);
      existing.pendingDamage += feedDamage;
      existing.triggers = effectiveTriggers;
      if (existing.batchTimer <= 0) existing.batchTimer = LIVING_FEED_BATCH_SEC;
    }
    return true;
  }

  return false;
}

function fireLivingTriggers(
  world: EngineWorldState,
  triggers: readonly TriggerBinding[],
  event: 'onHit' | 'onExpire',
  x: number,
  y: number,
  angle: number,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  for (const trig of triggers) {
    if (trig.event === event) {
      fireTriggerPayload(world, trig, x, y, angle, -1, onEnemyDeath, 0);
    }
  }
}

export function updateLivingWeapons(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  const lw = world.livingWeapons;

  // 1. Cryo-Spire
  const spire = lw.cryoSpire;
  if (spire) {
    spire.unfedSec += dt;
    spire.radiusBonus = Math.max(0, spire.radiusBonus - 0.15 * dt);
    const radius = spire.baseRadius * (1 + spire.radiusBonus);
    const r2 = radius * radius;

    // Buff player shots flying through the spire field (+1 Chill and +30% damage, once each)
    for (let i = 0; i < world.playerBullets.length; i += 1) {
      const b = world.playerBullets[i];
      if (!b.active || spire.buffedBulletSerials.has(b.serial)) continue;
      const dx = b.x - spire.x;
      const dy = b.y - spire.y;
      if (dx * dx + dy * dy <= r2) {
        spire.buffedBulletSerials.add(b.serial);
        b.damage *= 1.3;
        b.rimeStacksOnHit = Math.min(4, b.rimeStacksOnHit + 1);
      }
    }

    if (spire.pendingDamage > 0) {
      spire.batchTimer -= dt;
      if (spire.batchTimer <= 0) {
        const dmg = spire.pendingDamage;
        spire.pendingDamage = 0;
        let hitAny = false;
        let aimA = 0;
        for (let i = 0; i < world.enemies.length; i += 1) {
          const e = world.enemies[i];
          if (e.hp <= 0) continue;
          const dx = e.x - spire.x;
          const dy = e.y - spire.y;
          if (dx * dx + dy * dy <= r2) {
            hitAny = true;
            aimA = Math.atan2(dy, dx);
            applyRimeAndShatter(
              world,
              e,
              dmg,
              false,
              spire.rimeStacks,
              0,
              0,
              false,
              1,
              'cryo_spire',
              0,
              spire.triggers,
              0,
              onEnemyDeath
            );
            dealEnemyDamage(world, e, dmg, 'cryo_spire', 0, 'direct', true);
            if (e.hp <= 0 && onEnemyDeath) onEnemyDeath(e);
          }
        }
        spawnBlastRing(world, spire.x, spire.y, radius, '#7DD3FC', true);
        if (hitAny) {
          fireLivingTriggers(world, spire.triggers, 'onHit', spire.x, spire.y, aimA, onEnemyDeath);
        }
      }
    }

    if (spire.unfedSec >= 4.0) {
      lw.cryoSpire = null;
    }
  }

  // 2. The Big One (`big_mine`)
  const mine = lw.bigMine;
  if (mine) {
    mine.ageSec += dt;
    mine.unfedSec += dt;

    if (mine.pendingDamage > 0) {
      mine.batchTimer -= dt;
      if (mine.batchTimer <= 0) {
        mine.storedDamage += mine.pendingDamage;
        mine.pendingDamage = 0;
        spawnBlastRing(world, mine.x, mine.y, 44, '#FBBF24', true);
      }
    }

    // Grows by itself for the first 5s (+20% of base shot per second)
    if (mine.ageSec <= 5.0) {
      mine.storedDamage += mine.baseDamage * 0.2 * dt;
    }
    // Above base damage, drains 8%/s after 3s unfed
    if (mine.unfedSec > 3.0 && mine.storedDamage > mine.baseDamage) {
      mine.storedDamage = Math.max(
        mine.baseDamage,
        mine.storedDamage - (mine.storedDamage - mine.baseDamage) * 0.08 * dt
      );
    }

    // Allied shots passing through add half their damage
    const absorbR2 = 54 * 54;
    for (let i = 0; i < world.playerBullets.length; i += 1) {
      const b = world.playerBullets[i];
      if (!b.active || mine.absorbedBulletSerials.has(b.serial)) continue;
      const dx = b.x - mine.x;
      const dy = b.y - mine.y;
      if (dx * dx + dy * dy <= absorbR2) {
        mine.absorbedBulletSerials.add(b.serial);
        mine.storedDamage += b.damage * 0.5;
        mine.unfedSec = 0;
      }
    }

    // Proximity trigger within 84px -> arms in 0.4s
    if (!mine.armed) {
      const proxR2 = 84 * 84;
      for (let i = 0; i < world.enemies.length; i += 1) {
        const e = world.enemies[i];
        if (e.hp <= 0) continue;
        const dx = e.x - mine.x;
        const dy = e.y - mine.y;
        if (dx * dx + dy * dy <= proxR2) {
          mine.armed = true;
          mine.armTimer = 0.4;
          break;
        }
      }
    } else {
      mine.armTimer -= dt;
      if (mine.armTimer <= 0) {
        const blastDmg = mine.storedDamage + mine.pendingDamage;
        const blastR2 = mine.radius * mine.radius;
        let hitAny = false;
        let aimA = 0;
        for (let i = 0; i < world.enemies.length; i += 1) {
          const e = world.enemies[i];
          if (e.hp <= 0) continue;
          const dx = e.x - mine.x;
          const dy = e.y - mine.y;
          if (dx * dx + dy * dy <= blastR2) {
            hitAny = true;
            aimA = Math.atan2(dy, dx);
            dealEnemyDamage(world, e, blastDmg, 'big_mine', 0, 'direct', true);
            if (e.hp <= 0 && onEnemyDeath) onEnemyDeath(e);
          }
        }
        spawnBlastRing(world, mine.x, mine.y, mine.radius, '#FB923C', true);
        spawnExplosionParticles(world, mine.x, mine.y, '#FDE047', 16);
        spawnFloatingText(world, mine.x, mine.y - 24, `BOOM ${Math.round(blastDmg)}`, '#FDE047', 0.85);
        if (hitAny) {
          fireLivingTriggers(world, mine.triggers, 'onHit', mine.x, mine.y, aimA, onEnemyDeath);
        }
        fireLivingTriggers(world, mine.triggers, 'onExpire', mine.x, mine.y, aimA, onEnemyDeath);
        lw.bigMine = null;
      }
    }
  }

  // 3. Queen Wasp (`queen_wasp`)
  const queen = lw.queenWasp;
  if (queen) {
    queen.sinceKillSec += dt;
    if (queen.sinceKillSec >= 8.0 && queen.drones > 0) {
      queen.drones -= 1;
      queen.sinceKillSec = 0;
    }

    const nearest = findNearestEnemy(world, queen.x, queen.y, -1);
    if (nearest) {
      const dx = nearest.x - queen.x;
      const dy = nearest.y - queen.y;
      const dist = Math.hypot(dx, dy);
      queen.angle = Math.atan2(dy, dx);
      if (dist > 34) {
        const move = Math.min(dist - 24, 340 * dt);
        queen.x += Math.cos(queen.angle) * move;
        queen.y += Math.sin(queen.angle) * move;
      }
    }

    // Autonomous sting every 0.6s at 40%
    queen.stingTimer -= dt;
    if (queen.stingTimer <= 0 && nearest) {
      queen.stingTimer = 0.6;
      const stingDmg = queen.baseDamage * 0.4 * (1 + queen.drones * 0.08);
      dealEnemyDamage(world, nearest, stingDmg, 'queen_wasp', 0, 'direct', true);
      if (nearest.hp <= 0) {
        queen.drones = Math.min(queen.maxDrones, queen.drones + 1);
        queen.sinceKillSec = 0;
        if (onEnemyDeath) onEnemyDeath(nearest);
      }
    }

    // Batched feed dive
    if (queen.pendingDamage > 0) {
      queen.batchTimer -= dt;
      if (queen.batchTimer <= 0) {
        const diveDmg = queen.pendingDamage * (1 + queen.drones * 0.08);
        queen.pendingDamage = 0;
        if (nearest) {
          queen.x = nearest.x - Math.cos(queen.angle) * 20;
          queen.y = nearest.y - Math.sin(queen.angle) * 20;
          dealEnemyDamage(world, nearest, diveDmg, 'queen_wasp', 0, 'direct', true);
          spawnExplosionParticles(world, nearest.x, nearest.y, '#C084FC', 8);
          fireLivingTriggers(
            world,
            queen.triggers,
            'onHit',
            nearest.x,
            nearest.y,
            queen.angle,
            onEnemyDeath
          );
          if (nearest.hp <= 0) {
            queen.drones = Math.min(queen.maxDrones, queen.drones + 1);
            queen.sinceKillSec = 0;
            if (onEnemyDeath) onEnemyDeath(nearest);
          }
        }
      }
    }
  }
}

export function drawLivingWeapons(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const lw = world.livingWeapons;
  const t = world.totalTime;

  if (lw.cryoSpire) {
    const s = lw.cryoSpire;
    const r = s.baseRadius * (1 + s.radiusBonus);
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Indigo/gold rare core
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 14);
    ctx.lineTo(s.x + 9, s.y);
    ctx.lineTo(s.x, s.y + 14);
    ctx.lineTo(s.x - 9, s.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (lw.bigMine) {
    const m = lw.bigMine;
    const pulse = m.armed ? 1 + Math.sin(t * 28) * 0.16 : 1 + Math.sin(t * 5) * 0.05;
    ctx.save();
    ctx.strokeStyle = m.armed ? 'rgba(249, 115, 22, 0.85)' : 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#312E81';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(m.x, m.y, (14 + m.feedCount * 1.1) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = m.armed ? '#EF4444' : '#FBBF24';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (lw.queenWasp) {
    const q = lw.queenWasp;
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);
    ctx.fillStyle = '#4C1D95';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Orbiting drones
    for (let d = 0; d < q.drones; d += 1) {
      const a = t * 3.2 + (d * Math.PI * 2) / Math.max(1, q.drones);
      const dx = q.x + Math.cos(a) * 22;
      const dy = q.y + Math.sin(a) * 22;
      ctx.fillStyle = '#E879F9';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
