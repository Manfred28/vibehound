/**
 * Hades/Brotato Barrel-Roll / Boost Dash System (docs/FLIGHT_RULES.md).
 *
 * - 0.22s of full bullet i-frames on a ~0.9s base cooldown
 * - Iron Broadhead Heavy Roll clears up to 3 enemy bullets (ORD-R2 exception)
 * - Slipstream Coil relic fires Slot 1 free on bullet graze during dash (0.40s ICD)
 * - Afterburn Trail relic drops a burning wake zone
 * - Slipstream Spark relic zaps the nearest enemy on dash start
 */

import { soundEngine } from '../audio';
import {
  distToPlayerHitbox,
  ENEMY_BULLET_CAP,
  spawnArcBolt,
  spawnBlastRing,
  spawnFireZone,
  spawnFloatingText,
  spawnParticle,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { emitCastNode } from '../ordnance/emitCast';
import { onBossRelicRoll } from '../relics/bossRelics';
import { dealEnemyDamage } from '../ordnance/enemyDamage';

export const BASE_DASH_DURATION_SEC = 0.22;
export const DASH_RECOVERY_SEC = 0.2;
export const BASE_DASH_COOLDOWN_SEC = 0.9;
export const BASE_DASH_SPEED = 680;
export const SLIPSTREAM_BULLET_ICD_SEC = 0.4;
const HEAVY_ROLL_CLEAR_RADIUS = 110;
const HEAVY_ROLL_CLEAR_CAP = 3;
const SLIPSTREAM_GRAZE_RADIUS = 58;

export interface BarrelRollInput {
  moveX: number;
  moveY: number;
  pressedDash: boolean;
}

export function isPlayerDashInvulnerable(world: EngineWorldState): boolean {
  return world.player.dashTimer > 0;
}

export function shaveDashCooldown(world: EngineWorldState, seconds: number): void {
  const p = world.player;
  if (p.dashCharges >= p.maxDashCharges) {
    p.dashCooldownTimer = 0;
    return;
  }
  p.dashCooldownTimer -= seconds;
  while (p.dashCooldownTimer <= 0 && p.dashCharges < p.maxDashCharges) {
    p.dashCharges += 1;
    if (p.dashCharges < p.maxDashCharges) {
      p.dashCooldownTimer += world.defenseProfile.dashCooldownSec;
    } else {
      p.dashCooldownTimer = 0;
    }
  }
}

export function tryStartBarrelRoll(
  world: EngineWorldState,
  input: BarrelRollInput,
  onEnemyDeath?: (enemy: EnemyUnit) => void
): boolean {
  if (!input.pressedDash) return false;
  const p = world.player;
  if (p.dashTimer > 0 || p.dashCharges <= 0) return false;
  if (world.castPlan?.hasRollDump && world.totalTime - world.lastRollAt < 0.6) {
    return false;
  }

  const def = world.defenseProfile;
  world.lastRollAt = world.totalTime;
  p.dashCharges -= 1;
  if (p.dashCooldownTimer <= 0) {
    p.dashCooldownTimer = def.dashCooldownSec;
  }
  p.dashDuration = def.dashDurationSec;
  p.dashTimer = def.dashDurationSec;
  p.dashAfterimageAccum = 0;
  world.dashesUsed += 1;

  // Dash along movement vector if held, else along aim heading
  const moveMag = Math.hypot(input.moveX, input.moveY);
  if (moveMag > 0.1) {
    p.dashDirX = input.moveX / moveMag;
    p.dashDirY = input.moveY / moveMag;
  } else {
    p.dashDirX = Math.cos(p.aimAngle);
    p.dashDirY = Math.sin(p.aimAngle);
  }
  // Roll toward the lateral side of the dash relative to the nose (cosmetic)
  const sideways = p.dashDirY * Math.cos(p.aimAngle) - p.dashDirX * Math.sin(p.aimAngle);
  p.dashRollSign = sideways < -0.05 ? -1 : 1;
  p.dashRecoveryTimer = 0;

  soundEngine.playBarrelRoll();
  spawnBlastRing(world, p.x, p.y, 44, '#FEF08A', true);

  // Roll-Dump boss retrofit: fire all blocks at once (at most once per 0.6s, only with enemies in arena)
  if (
    world.castPlan?.hasRollDump &&
    world.enemies.length > 0 &&
    world.totalTime - world.lastRollDumpAt >= 0.6
  ) {
    world.lastRollDumpAt = world.totalTime;
    const muzzleX = p.x + Math.cos(p.aimAngle) * 20;
    const muzzleY = p.y + Math.sin(p.aimAngle) * 20;
    for (const block of world.castPlan.blocks) {
      for (const node of block.rootNodes) {
        emitCastNode(world, node, muzzleX, muzzleY, p.aimAngle, 1.0, -1, onEnemyDeath);
      }
    }
  }

  // Iron Broadhead Heavy Roll: ORD-R2 capped bullet clear (max 3 enemy bullets)
  if (def.heavyRoll) {
    let cleared = 0;
    const r2 = HEAVY_ROLL_CLEAR_RADIUS * HEAVY_ROLL_CLEAR_RADIUS;
    for (let i = 0; i < ENEMY_BULLET_CAP && cleared < HEAVY_ROLL_CLEAR_CAP; i += 1) {
      const eb = world.enemyBullets[i];
      if (!eb.active) continue;
      const dx = eb.x - p.x;
      const dy = eb.y - p.y;
      if (dx * dx + dy * dy <= r2) {
        eb.active = false;
        cleared += 1;
        spawnParticle(world, eb.x, eb.y, 0, 0, 5, 0.22, '#FBBF24', 0.9, 'spark');
      }
    }
    if (cleared > 0) {
      spawnFloatingText(world, p.x, p.y - 24, `DEFLECT x${cleared}`, '#FBBF24', 0.7);
    }
  }

  onBossRelicRoll(world);

  // Afterburn Trail relic: drop a burning wake behind the plane
  if (world.ownedRelicIds.has('afterburn_trail')) {
    spawnFireZone(world, p.x, p.y, 58, 18, 2.4, false, [], p.aimAngle);
  }

  // Slipstream Spark relic: zap nearest enemy on roll start
  if (world.ownedRelicIds.has('slipstream_spark') && onEnemyDeath) {
    let nearest: EnemyUnit | null = null;
    let bestD2 = 340 * 340;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const e = world.enemies[i];
      if (e.hp <= 0 || e.pendingRemoval) continue;
      const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        nearest = e;
      }
    }
    if (nearest) {
      spawnArcBolt(world, p.x, p.y, nearest.x, nearest.y, false);
      dealEnemyDamage(world, nearest, 26, 'arc_spark', 0, 'secondary', false, 1);
      nearest.hitFlash = Math.max(nearest.hitFlash, 0.08);
      if (nearest.hp <= 0 && onEnemyDeath) onEnemyDeath(nearest);
    }
  }

  return true;
}

export function tickBarrelRoll(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath?: (enemy: EnemyUnit) => void
): void {
  const p = world.player;
  const def = world.defenseProfile;

  if (p.slipstreamIcd > 0) {
    p.slipstreamIcd = Math.max(0, p.slipstreamIcd - dt);
  }

  if (p.dashRecoveryTimer > 0) {
    p.dashRecoveryTimer = Math.max(0, p.dashRecoveryTimer - dt);
  }

  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    if (p.dashTimer === 0) {
      p.dashRecoveryTimer = DASH_RECOVERY_SEC;
    }
    p.dashAfterimageAccum += dt;
    if (p.dashAfterimageAccum >= 0.035) {
      p.dashAfterimageAccum = 0;
      spawnParticle(
        world,
        p.x - p.dashDirX * 14,
        p.y - p.dashDirY * 14,
        -p.dashDirX * 40,
        -p.dashDirY * 40,
        6,
        0.18,
        '#FEF3C7',
        0.9,
        'smoke'
      );
    }

    // Cosmetic propwash swirl when barrel-rolling through enemy bullets in standard encounters
    // (flightSky encounters handle b.rolledThrough & propwash inside flightSky.ts).
    if (!world.flightSky && world.activeEnemyBulletCount > 0) {
      const px = -p.dashDirY;
      const py = p.dashDirX;
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const eb = world.enemyBullets[i];
        if (!eb.active || eb.rolledThrough || eb.radius >= 60) continue;
        if (distToPlayerHitbox(p, eb.x, eb.y) <= eb.radius + 10) {
          eb.rolledThrough = true;
          for (const sgn of [-1, 1] as const) {
            spawnParticle(
              world,
              eb.x + px * sgn * 4,
              eb.y + py * sgn * 4,
              -p.dashDirX * 48 + px * sgn * 72,
              -p.dashDirY * 48 + py * sgn * 72,
              3.1,
              0.22,
              sgn === 1 ? '#E0F2FE' : '#F8FAFC',
              0.88,
              'smoke'
            );
          }
        }
      }
    }

    // Slipstream Coil: bullet graze during Barrel-Roll fires Slot 1 free (0.40s ICD)
    if (
      world.ownedRelicIds.has('slipstream_coil') &&
      p.slipstreamIcd <= 0 &&
      world.castPlan &&
      world.castPlan.blocks.length > 0 &&
      world.castPlan.blocks[0].rootNodes.length > 0
    ) {
      const grazeR2 = SLIPSTREAM_GRAZE_RADIUS * SLIPSTREAM_GRAZE_RADIUS;
      let grazed = false;
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const eb = world.enemyBullets[i];
        if (!eb.active) continue;
        const dx = eb.x - p.x;
        const dy = eb.y - p.y;
        if (dx * dx + dy * dy <= grazeR2) {
          grazed = true;
          break;
        }
      }
      if (grazed) {
        p.slipstreamIcd = SLIPSTREAM_BULLET_ICD_SEC;
        const node = world.castPlan.blocks[0].rootNodes[0];
        const muzzleX = p.x + Math.cos(p.aimAngle) * 18;
        const muzzleY = p.y + Math.sin(p.aimAngle) * 18;
        emitCastNode(
          world,
          node,
          muzzleX,
          muzzleY,
          p.aimAngle,
          1.0,
          -1,
          onEnemyDeath ?? (() => {})
        );
        spawnFloatingText(world, p.x, p.y - 26, 'SLIPSTREAM!', '#7DD3FC', 0.65);
      }
    }
  }

  // Recharge dash charges smoothly
  if (p.dashCharges < p.maxDashCharges) {
    p.dashCooldownTimer -= dt;
    if (p.dashCooldownTimer <= 0) {
      p.dashCharges += 1;
      if (p.dashCharges < p.maxDashCharges) {
        p.dashCooldownTimer = def.dashCooldownSec;
      } else {
        p.dashCooldownTimer = 0;
      }
    }
  } else {
    p.dashCooldownTimer = 0;
  }
}
