import { soundEngine } from '../audio';
import {
  distToPlayerHitbox,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  type EnemyBullet,
  EngineWorldState,
  formatEnemyBulletSource,
  hasActiveBountyMutator,
  PLAYER_HITBOX_RADIUS,
  PLAYER_SKIM_MARGIN,
  SanctuaryZoneHazard,
  segmentHitsPlayerHitbox,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { VORTEX_BULLET_SLOW } from '../world/constants';
import {
  getBouncePad,
  getReboundAngle,
  getReboundSpeed,
  MIN_POST_BOUNCE_LIFETIME_SEC,
} from './bulletBounce';

export type DamagePlayerFn = (
  rawDamage: number,
  accuracy: number,
  isHeavy: boolean,
  isBoss: boolean,
  source: string
) => void;

export function updateWebSlowZones(world: EngineWorldState, dt: number): void {
  const p = world.player;
  p.webSlowed = false;
  p.webSlowMult = 1.0;
  if (world.webSlowZones.length === 0) return;

  for (let i = world.webSlowZones.length - 1; i >= 0; i -= 1) {
    const z = world.webSlowZones[i];
    z.age += dt;
    if (z.age >= z.duration) {
      world.webSlowZones.splice(i, 1);
      continue;
    }
    if (z.age >= z.telegraphSec) {
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const r = z.radius + PLAYER_HITBOX_RADIUS * 0.6;
      if (dx * dx + dy * dy <= r * r) {
        p.webSlowed = true;
        p.webSlowMult = Math.min(p.webSlowMult, z.slowMult);
      }
    }
  }
}

/** A bullet must fly this long before it can bounce, so nobody is shot point-blank off a wall. */
const RETURN_MIN_AGE_SEC = 0.4;
const RETURN_SPEED_MULT = 0.75;

/** Return to Sender: one plain bounce, by the angle and never toward the player. */
function returnFromEdge(world: EngineWorldState, b: EnemyBullet): void {
  if (b.returned || b.age < RETURN_MIN_AGE_SEC || b.piercesPlayer) return;
  const ab = world.arenaBounds;
  const pad = b.radius;
  const hitX = (b.x <= ab.minX + pad && b.vx < 0) || (b.x >= ab.maxX - pad && b.vx > 0);
  const hitY = (b.y <= ab.minY + pad && b.vy < 0) || (b.y >= ab.maxY - pad && b.vy > 0);
  if (!hitX && !hitY) return;
  b.returned = true;
  b.vx *= hitX ? -RETURN_SPEED_MULT : RETURN_SPEED_MULT;
  b.vy *= hitY ? -RETURN_SPEED_MULT : RETURN_SPEED_MULT;
  b.baseVx = b.vx;
  b.baseVy = b.vy;
  b.angle = Math.atan2(b.vy, b.vx);
  b.waveAmp = 0;
  b.sickleBrakeAt = 0;
  b.bouncesRemaining = 0;
  b.kinematic = 'linear';
  b.kinStage = 2;
  b.kinTriggerAt = 0;
  b.kinDropsLeft = 0;
  b.kinSwellRate = 0;
}

/**
 * How fast time runs for an enemy bullet here. A Gravity Vortex slows it once, however many overlap,
 * and never clears or turns it (ORD-R2).
 */
function getBulletPace(world: EngineWorldState, x: number, y: number): number {
  for (const z of world.vortexZones) {
    if (z.active && (x - z.x) ** 2 + (y - z.y) ** 2 <= z.radius * z.radius) return VORTEX_BULLET_SLOW;
  }
  return 1;
}

export function updateEnemyBullets(
  world: EngineWorldState,
  frameDt: number,
  damagePlayer: DamagePlayerFn
): void {
  const p = world.player;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;

    // Slowing its whole clock, not its speed, keeps every curve, brake and range the same.
    const dt = frameDt * getBulletPace(world, b.x, b.y);
    b.lifetime -= dt;
    b.age += dt;
    b.kinPhaseTimer += dt;
    if (b.chaffImmuneTimer > 0) {
      b.chaffImmuneTimer = Math.max(0, b.chaffImmuneTimer - frameDt);
    }
    if (b.skimFlashTimer > 0) {
      b.skimFlashTimer = Math.max(0, b.skimFlashTimer - frameDt);
    }
    // Velocity-Ramping Solar Sickle: glides slow, brakes briefly, then curves sharply at high speed!
    if (b.sickleBrakeAt !== undefined && b.sickleBrakeAt > 0) {
      b.waveAge += dt;
      if (!b.sickleCurved) {
        const brakeStart = Math.max(0.08, b.sickleBrakeAt - 0.2);
        if (b.waveAge >= b.sickleBrakeAt) {
          b.sickleCurved = true;
          const nextAng = b.angle + (b.sickleCurveRad ?? 0.72);
          const accelSpd = b.sickleAccelSpeed ?? 292;
          b.angle = nextAng;
          b.vx = Math.cos(nextAng) * accelSpd;
          b.vy = Math.sin(nextAng) * accelSpd;
          spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 4);
        } else if (b.waveAge >= brakeStart) {
          const brakeFrac = (b.waveAge - brakeStart) / Math.max(0.05, b.sickleBrakeAt - brakeStart);
          const damp = Math.max(0.24, 1 - brakeFrac * 0.72);
          b.vx = b.baseVx * damp;
          b.vy = b.baseVy * damp;
        }
      }
    } else if (b.waveAmp > 0 && b.waveFreq > 0) {
      b.waveAge += dt;
      const baseSpd = Math.hypot(b.baseVx, b.baseVy) || 1;
      // Unit perpendicular vector to travel direction
      const perpX = -b.baseVy / baseSpd;
      const perpY = b.baseVx / baseSpd;
      const lateralVel =
        Math.cos(b.waveAge * b.waveFreq + b.wavePhase) * b.waveAmp * b.waveFreq;
      b.vx = b.baseVx + perpX * lateralVel;
      b.vy = b.baseVy + perpY * lateralVel;
      b.angle = Math.atan2(b.vy, b.vx);
    } else if (b.kinematic === 'rail_accel') {
      // Two-Stage Accelerator: glides on locked vector, then snaps to high velocity (never re-aims)
      if (b.kinStage === 0 && b.age >= b.kinTriggerAt) {
        b.kinStage = 2;
        b.kinPhaseTimer = 0;
        b.vx = b.baseVx * b.kinSpeedMult;
        b.vy = b.baseVy * b.kinSpeedMult;
        const cos = Math.cos(b.angle);
        const sin = Math.sin(b.angle);
        const nx = -sin;
        const ny = cos;
        const sparkColor = b.style === 'void_lance' ? '#C084FC' : '#F472B6';
        for (let k = 0; k < 4; k += 1) {
          const spread = (k - 1.5) * 34;
          spawnParticle(
            world,
            b.x - cos * 4,
            b.y - sin * 4,
            -cos * (110 + k * 24) + nx * spread,
            -sin * (110 + k * 24) + ny * spread,
            2.2,
            0.18,
            k % 2 === 0 ? '#FFFFFF' : sparkColor,
            0.85,
            'spark'
          );
        }
        soundEngine.playRailSnap();
      }
    } else if (b.kinematic === 'lazy_seeker') {
      // Limited-Turn Seeker: gentle homing with hard time + total-radians turn budget, then locks straight
      if (b.kinStage === 0) {
        if (b.age >= b.kinTriggerAt || b.kinTurnBudget <= 1e-6) {
          b.kinStage = 2;
          b.kinPhaseTimer = 0;
        } else {
          const toPlayer = Math.atan2(p.y - b.y, p.x - b.x);
          let diff = toPlayer - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxStep = Math.min(b.kinTurnRate * dt, b.kinTurnBudget);
          const step = Math.max(-maxStep, Math.min(maxStep, diff));
          b.angle += step;
          b.kinTurnBudget = Math.max(0, b.kinTurnBudget - Math.abs(step));
          const spd = Math.hypot(b.baseVx, b.baseVy);
          b.vx = Math.cos(b.angle) * spd;
          b.vy = Math.sin(b.angle) * spd;
          if (b.kinTurnBudget <= 1e-6) {
            b.kinStage = 2;
            b.kinPhaseTimer = 0;
          }
        }
      }
    } else if (b.kinematic === 'hang_mine') {
      // Decelerating Hang-Mine: smooth quadratic drag to halt, hovers briefly, then fizzles cleanly
      if (b.kinStage === 0) {
        const triggerAt = Math.max(0.05, b.kinTriggerAt);
        const frac = Math.max(0, Math.min(1, b.age / triggerAt));
        const damp = (1 - frac) * (1 - frac);
        b.vx = b.baseVx * damp;
        b.vy = b.baseVy * damp;
        // Proximity Safety Guard: never park a lingering mine right on top of Barnaby
        if (frac >= 0.7 && Math.hypot(b.x - p.x, b.y - p.y) < 92) {
          b.lifetime = Math.min(b.lifetime, 0.25);
        }
        if (b.age >= triggerAt) {
          b.kinStage = 1;
          b.kinPhaseTimer = 0;
          b.vx = 0;
          b.vy = 0;
          b.lifetime = Math.min(b.lifetime, b.kinAuxDuration);
        }
      } else if (b.kinStage === 1) {
        b.vx = 0;
        b.vy = 0;
      }
    } else if (b.kinematic === 'boomerang') {
      // Stall-and-Return: flies outbound, stalls inside arena bounds with apex glint, returns along reversed vector
      const ab = world.arenaBounds;
      if (b.kinStage === 0) {
        const nearWallOutward =
          (b.x <= ab.minX + 24 && b.vx < 0) ||
          (b.x >= ab.maxX - 24 && b.vx > 0) ||
          (b.y <= ab.minY + 24 && b.vy < 0) ||
          (b.y >= ab.maxY - 24 && b.vy > 0);
        if (b.age >= b.kinTriggerAt || nearWallOutward) {
          b.kinStage = 1;
          b.kinPhaseTimer = 0;
          b.vx = 0;
          b.vy = 0;
          b.x = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x));
          b.y = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y));
        }
      } else if (b.kinStage === 1) {
        b.vx = 0;
        b.vy = 0;
        if (b.kinPhaseTimer >= b.kinAuxDuration) {
          b.kinStage = 2;
          b.kinPhaseTimer = 0;
          b.vx = -b.baseVx * b.kinSpeedMult;
          b.vy = -b.baseVy * b.kinSpeedMult;
          b.angle = Math.atan2(b.vy, b.vx);
          b.lifetime = Math.min(b.lifetime, 1.45);
        }
      }
    } else if (b.kinematic === 'recall') {
      // Copper Munchkin Call It In: fly outbound, brake over final 0.25s, hang with thread, recall to owner.
      const owner =
        b.ownerId !== undefined
          ? world.enemies.find((e) => e.id === b.ownerId && e.hp > 0 && !e.pendingRemoval)
          : undefined;
      if (!owner) {
        // Owner died: drop grey coin and stop hurting immediately.
        b.active = false;
        world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
        spawnParticle(
          world,
          b.x,
          b.y,
          b.vx * 0.12 + (Math.random() - 0.5) * 24,
          85 + Math.random() * 35,
          Math.max(4.5, b.radius * 0.72),
          0.48,
          '#94A3B8',
          0.96,
          'coin',
          b.angle,
          (Math.random() - 0.5) * 10
        );
        continue;
      }

      const ab = world.arenaBounds;
      if (b.kinStage === 0) {
        const triggerAt = Math.max(0.05, b.kinTriggerAt);
        const brakeDur = Math.min(triggerAt, Math.max(0.05, b.kinBrakeDuration));
        const brakeStart = triggerAt - brakeDur;
        const nearWallOutward =
          (b.x <= ab.minX + 20 && b.vx < 0) ||
          (b.x >= ab.maxX - 20 && b.vx > 0) ||
          (b.y <= ab.minY + 20 && b.vy < 0) ||
          (b.y >= ab.maxY - 20 && b.vy > 0);
        if (b.age >= triggerAt || nearWallOutward) {
          b.kinStage = 1;
          b.kinPhaseTimer = 0;
          b.vx = 0;
          b.vy = 0;
          b.x = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x));
          b.y = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y));
          if (Math.hypot(b.x - p.x, b.y - p.y) < 92) {
            b.lifetime = Math.min(b.lifetime, 0.25);
          }
        } else if (b.age >= brakeStart) {
          const brakeFrac = Math.max(0, Math.min(1, (b.age - brakeStart) / brakeDur));
          const damp = Math.max(0, 1 - brakeFrac);
          b.vx = b.baseVx * damp;
          b.vy = b.baseVy * damp;
        }
      } else if (b.kinStage === 1) {
        b.vx = 0;
        b.vy = 0;
        if (b.kinPhaseTimer >= b.kinAuxDuration) {
          b.kinStage = 2;
          b.kinPhaseTimer = 0;
          b.lifetime = Math.min(b.lifetime, 1.6);
        }
      } else {
        const dxO = owner.x - b.x;
        const dyO = owner.y - b.y;
        const distO = Math.hypot(dxO, dyO);
        const retSpd = Math.hypot(b.baseVx, b.baseVy) * b.kinSpeedMult;
        if (distO <= owner.radius + b.radius * 0.5 || distO <= retSpd * dt + 3) {
          b.active = false;
          world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
          spawnParticle(world, owner.x, owner.y, 0, -18, 2.8, 0.2, '#FEF08A', 0.9, 'spark');
          continue;
        }
        b.angle = Math.atan2(dyO, dxO);
        b.vx = (dxO / distO) * retSpd;
        b.vy = (dyO / distO) * retSpd;
      }
    }
    const stepX = b.vx * dt;
    const stepY = b.vy * dt;
    b.x += stepX;
    b.y += stepY;

    if (b.kinematic === 'ladder') {
      b.kinDistTraveled += Math.hypot(stepX, stepY);
      const dropInterval = Math.max(10, b.kinTriggerAt);
      while (b.kinDropsLeft > 0 && b.kinDistTraveled >= b.kinNextDropAt) {
        b.kinNextDropAt += dropInterval;
        b.kinDropsLeft -= 1;
        const side = b.kinLadderSide;
        if (b.kinLadderMode === 1) {
          b.kinLadderSide = side === 1 ? -1 : 1;
        }
        // Fairness: skip a drop when the bar is within 60px of the player.
        if (Math.hypot(b.x - p.x, b.y - p.y) >= 60) {
          let activeChildren = 0;
          for (let j = 0; j < ENEMY_BULLET_CAP; j += 1) {
            const eb = world.enemyBullets[j];
            if (eb.active && eb.parentSerial === b.bulletSerial) {
              activeChildren += 1;
            }
          }
          const overcharged = hasActiveBountyMutator(world, 'overcharged_munitions');
          const coinDmg = overcharged ? Math.max(1, Math.round(b.damage / 1.14)) : b.damage;
          const coinAtk = {
            damage: coinDmg,
            accuracy: b.accuracy,
            isHeavy: false,
            isBoss: b.isBoss,
          };
          const drops: Array<[number, number]> =
            b.kinLadderMode === 1
              ? [
                  [b.angle + side * (Math.PI * 0.5), b.kinChildSpeed],
                  [b.angle + side * (Math.PI * 0.5), b.kinChildAltSpeed],
                ]
              : [
                  [b.angle - Math.PI * 0.5, b.kinChildSpeed],
                  [b.angle + Math.PI * 0.5, b.kinChildSpeed],
                ];
          for (const [ang, spd] of drops) {
            if (activeChildren >= 10) break;
            const child = spawnEnemyBullet(
              world,
              b.x,
              b.y,
              ang,
              spd,
              ENEMY_BULLET_RADII.gold_coin,
              'gold_coin',
              coinAtk,
              b.kinChildLifetime,
              undefined,
              undefined,
              false,
              b.ownerKind
            );
            if (child) {
              child.parentSerial = b.bulletSerial;
              activeChildren += 1;
            }
          }
        }
      }
    } else if (b.kinematic === 'swell') {
      b.kinDistTraveled += Math.hypot(stepX, stepY);
      if (b.kinDistTraveled > b.kinTriggerAt) {
        b.radius = Math.min(
          b.kinMaxRadius,
          b.baseRadius + (b.kinDistTraveled - b.kinTriggerAt) * b.kinSwellRate
        );
      }
    }

    if (world.activeEncounter?.flight?.bulletsReturn) returnFromEdge(world, b);

    // Wall-Ricochet Sun-Discs & Ricochet Airspace Bounty heavy shell rebounds
    const bounds = world.arenaBounds;
    if (b.bouncesRemaining && b.bouncesRemaining > 0) {
      const pad = getBouncePad(b.radius);
      let bouncedWall = false;
      if (b.x <= bounds.minX + pad && b.vx < 0) {
        b.x = bounds.minX + pad;
        b.vx = -b.vx;
        bouncedWall = true;
      } else if (b.x >= bounds.maxX - pad && b.vx > 0) {
        b.x = bounds.maxX - pad;
        b.vx = -b.vx;
        bouncedWall = true;
      }
      if (b.y <= bounds.minY + pad && b.vy < 0) {
        b.y = bounds.minY + pad;
        b.vy = -b.vy;
        bouncedWall = true;
      } else if (b.y >= bounds.maxY - pad && b.vy > 0) {
        b.y = bounds.maxY - pad;
        b.vy = -b.vy;
        bouncedWall = true;
      }
      if (bouncedWall) {
        b.bouncesRemaining -= 1;
        b.lifetime = Math.max(b.lifetime, MIN_POST_BOUNCE_LIFETIME_SEC);
        // Rebounds bend slightly toward Barnaby. The wall mark is drawn from the same math.
        const spd = getReboundSpeed(b.vx, b.vy);
        const reflAng = getReboundAngle(b.x, b.y, b.vx, b.vy, p.x, p.y);
        b.angle = reflAng;
        b.vx = Math.cos(reflAng) * spd;
        b.vy = Math.sin(reflAng) * spd;
        b.baseVx = b.vx;
        b.baseVy = b.vy;
        spawnBlastRing(world, b.x, b.y, 26, '#FEF08A', false);
        spawnExplosionParticles(world, b.x, b.y, '#F5B041', 5);
        soundEngine.playSunDiscRicochet();
      }
    }

    const expiredByFuse = b.lifetime <= 0;
    const margin = Math.max(30, b.radius + 24);
    const outOfBounds =
      b.x < bounds.minX - margin ||
      b.x > bounds.maxX + margin ||
      b.y < bounds.minY - margin ||
      b.y > bounds.maxY + margin;

    if (expiredByFuse || outOfBounds) {
      b.active = false;
      world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);

      if (expiredByFuse && !outOfBounds && b.kinematic === 'hang_mine') {
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4) * Math.PI * 2 + 0.4;
          spawnParticle(
            world,
            b.x,
            b.y,
            Math.cos(a) * 34,
            Math.sin(a) * 34,
            2.4,
            0.28,
            k % 2 === 0 ? '#E2E8F0' : '#CBD5E1',
            0.88,
            'smoke'
          );
        }
      } else if (
        expiredByFuse &&
        !outOfBounds &&
        b.splitCount &&
        b.splitCount > 0 &&
        b.splitStyle
      ) {
        const splitStyle = b.splitStyle;
        const splitCount = b.splitCount;
        const splitSpeed = b.splitSpeed && b.splitSpeed > 0 ? b.splitSpeed : 172;
        const splitAtk = {
          damage: Math.max(4, Math.round(b.damage * 0.72)),
          accuracy: b.accuracy,
          isHeavy: false,
          isBoss: b.isBoss,
        };
        for (let s = 0; s < splitCount; s += 1) {
          const a = b.angle + (s / splitCount) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            b.x,
            b.y,
            a,
            splitSpeed,
            ENEMY_BULLET_RADII[splitStyle],
            splitStyle,
            splitAtk,
            4.2,
            undefined,
            undefined,
            false,
            b.ownerKind
          );
        }
        spawnBlastRing(world, b.x, b.y, 44, '#F97316', false);
        spawnExplosionParticles(world, b.x, b.y, '#FB923C', 7);
        soundEngine.playLavaBurst();
      }
      continue;
    }

    if (p.invulnTimer <= 0 && (!b.piercesPlayer || !b.hasHitPlayer)) {
      const hitRadiusScale = b.radius >= 60 ? 0.95 : 0.88;
      const hitDist = distToPlayerHitbox(p, b.x, b.y);
      if (hitDist > b.radius * hitRadiusScale) {
        // Cosmetic near-miss: the bullet is crossing the painted wings but not the hitbox.
        if (!b.skimmed && b.radius < 60 && hitDist <= b.radius * hitRadiusScale + PLAYER_SKIM_MARGIN) {
          b.skimmed = true;
          b.skimFlashTimer = 0.12;
          spawnSkimFeedback(world, b.x, b.y, b.vx, b.vy);
        }
      } else {
        if (b.piercesPlayer) {
          b.hasHitPlayer = true;
        } else {
          b.active = false;
          world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
        }
        damagePlayer(
          b.damage,
          b.accuracy,
          b.isHeavy,
          b.isBoss,
          formatEnemyBulletSource(b)
        );
      }
    }
  }
}

/**
 * Near-miss "skim": a small brass spark streak where the bullet grazed the wing, plus a brief
 * wing flutter on Barnaby and a very quiet whff. Explains the overlap without adding a mechanic.
 */
function spawnSkimFeedback(
  world: EngineWorldState,
  bx: number,
  by: number,
  bvx: number,
  bvy: number
): void {
  const p = world.player;
  const toB = Math.atan2(by - p.y, bx - p.x);
  const sx = p.x + Math.cos(toB) * 18;
  const sy = p.y + Math.sin(toB) * 18;
  const spd = Math.hypot(bvx, bvy) || 1;
  const ux = bvx / spd;
  const uy = bvy / spd;
  for (let k = 0; k < 3; k += 1) {
    spawnParticle(
      world,
      sx,
      sy,
      ux * (90 + k * 40) + (Math.random() - 0.5) * 40,
      uy * (90 + k * 40) + (Math.random() - 0.5) * 40,
      1.9 - k * 0.3,
      0.18,
      k === 0 ? '#FFFBEB' : '#FDE68A',
      0.86,
      'spark'
    );
  }
  p.skimFlutterTimer = 0.12;
  p.skimFlutterSide = Math.sin(toB - p.aimAngle) >= 0 ? 1 : -1;
  soundEngine.playSkim();
}

export function updateLavaFissures(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.lavaFissures.length === 0) return;
  const p = world.player;

  for (let i = world.lavaFissures.length - 1; i >= 0; i -= 1) {
    const f = world.lavaFissures[i];
    f.age += dt;
    if (f.age >= f.duration) {
      world.lavaFissures.splice(i, 1);
      spawnBlastRing(world, f.x, f.y, f.radius, '#F97316', false);
      spawnExplosionParticles(world, f.x, f.y, '#FB923C', 14);
      soundEngine.playLavaBurst();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.5);

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, f.x, f.y) <= f.radius) {
        damagePlayer(
          f.damage,
          f.accuracy,
          true,
          true,
          f.ownerKind ? `${f.ownerKind}.fissure` : 'lava_fissure'
        );
      }
    }
  }
}

export function updateRuneSeals(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.runeSeals.length === 0) return;
  const p = world.player;

  for (let i = world.runeSeals.length - 1; i >= 0; i -= 1) {
    const s = world.runeSeals[i];
    s.age += dt;

    if (s.isBoneCage) {
      if (s.gateRotSpeed) {
        s.gateAngle = (s.gateAngle ?? 0) + s.gateRotSpeed * dt;
      }
      // Active Bone-Cage perimeter burns if Barnaby crosses the wall outside the two 56° exit gates
      if (s.age >= 0.48 && s.age < s.duration && p.invulnTimer <= 0) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dist - s.radius) <= 13 + PLAYER_HITBOX_RADIUS) {
          const ang = Math.atan2(dy, dx);
          const gate = s.gateAngle ?? 0;
          const normDiff = (a: number, b: number) => {
            let d = (a - b) % (Math.PI * 2);
            if (d > Math.PI) d -= Math.PI * 2;
            if (d < -Math.PI) d += Math.PI * 2;
            return Math.abs(d);
          };
          const inGate =
            normDiff(ang, gate) <= 0.49 || normDiff(ang, gate + Math.PI) <= 0.49;
          if (!inGate) {
            damagePlayer(
              s.damage,
              s.accuracy,
              false,
              true,
              s.ownerKind ? `${s.ownerKind}.cage` : 'bone_cage'
            );
          }
        }
      }
      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        spawnBlastRing(world, s.x, s.y, s.radius, '#FEF3C7', false);
        spawnExplosionParticles(world, s.x, s.y, '#DC2626', 10);
      }
      continue;
    }

    // Lord Purr-dition's massive Crimson Smash AoE slam!
    if (s.isCrimsonSmash) {
      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        spawnBlastRing(world, s.x, s.y, s.radius, '#DC2626', false);
        spawnBlastRing(world, s.x, s.y, s.radius * 0.62, '#FEF08A', false);
        spawnExplosionParticles(world, s.x, s.y, '#EF4444', 20);
        spawnExplosionParticles(world, s.x, s.y, '#FBBF24', 12);
        soundEngine.playAirburstPop();
        soundEngine.playLavaBurst();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 12.0);
        world.hitstopTimer = Math.max(world.hitstopTimer, 0.045);

        // Scatter 8 slow radial embers from the impact crater
        const emberAtk = {
          damage: Math.max(6, Math.round(s.damage * 0.42)),
          accuracy: s.accuracy,
          isHeavy: false,
          isBoss: true,
        };
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2 + 0.2;
          spawnEnemyBullet(
            world,
            s.x + Math.cos(a) * 18,
            s.y + Math.sin(a) * 18,
            a,
            155,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            emberAtk,
            3.4,
            undefined,
            undefined,
            false,
            s.ownerKind ?? 'boss_purrdition'
          );
        }

        if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            true,
            s.ownerKind ? `${s.ownerKind}.smash` : 'crimson_smash'
          );
        }
      }
      continue;
    }

    // Arch-Baroness Nyx / Abyssal Maine Coon Void Gravity Well: gentle inward pull + collapse blast
    if (s.isVoidWell) {
      const pullRadius = s.radius * 1.48;
      if (s.age >= 0.3 && s.age < s.duration) {
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && dist <= pullRadius) {
          const falloff = 1 - (dist / pullRadius) * 0.55;
          const strength = Math.min(135, s.pullStrength ?? 58);
          const pullStep = strength * falloff * dt;
          p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dx / dist) * pullStep));
          p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dy / dist) * pullStep));
        }

        // Subtle inward-spiraling celestial dust motes
        if (Math.random() < dt * 10) {
          const a = Math.random() * Math.PI * 2;
          const r = s.radius * (0.68 + Math.random() * 0.45);
          spawnParticle(
            world,
            s.x + Math.cos(a) * r,
            s.y + Math.sin(a) * r,
            -Math.cos(a) * 68 - Math.sin(a) * 28,
            -Math.sin(a) * 68 + Math.cos(a) * 28,
            2.1,
            0.34,
            Math.random() < 0.45 ? '#FDE68A' : '#C084FC',
            0.94
          );
        }
      }

      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        spawnBlastRing(world, s.x, s.y, s.radius, '#C084FC', false);
        spawnBlastRing(world, s.x, s.y, s.radius * 0.56, '#FDE68A', false);
        spawnExplosionParticles(world, s.x, s.y, '#A855F7', 16);
        soundEngine.playVoidBlink();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 5.5);

        if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            true,
            s.ownerKind ? `${s.ownerKind}.well` : 'void_well'
          );
        }
      }
      continue;
    }

    // Standard delayed brimstone rune circle detonation
    if (s.age >= s.duration) {
      world.runeSeals.splice(i, 1);
      spawnBlastRing(world, s.x, s.y, s.radius, '#DC2626', false);
      spawnExplosionParticles(world, s.x, s.y, '#F87171', 12);
      soundEngine.playLavaBurst();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.0);

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
        damagePlayer(
          s.damage,
          s.accuracy,
          true,
          false,
          s.ownerKind ? `${s.ownerKind}.seal` : 'rune_seal'
        );
      }
    }
  }
}

export function updateEnemyHooks(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.activeHooks.length === 0) return;
  const p = world.player;

  for (let i = world.activeHooks.length - 1; i >= 0; i -= 1) {
    const h = world.activeHooks[i];
    const owner = world.enemies.find((e) => e.id === h.ownerEnemyId && e.hp > 0);
    if (!owner) {
      world.activeHooks.splice(i, 1);
      continue;
    }

    if (h.state === 'extending') {
      const stepX = h.vx * dt;
      const stepY = h.vy * dt;
      h.x += stepX;
      h.y += stepY;
      h.traveled += Math.hypot(stepX, stepY);

      if (distToPlayerHitbox(p, h.x, h.y) <= 11) {
        h.state = 'pulling';
        h.pullTimer = 0.44;
        owner.hookLatched = true;
        owner.hookBurstRemaining = 0;
        if (p.invulnTimer <= 0) {
          damagePlayer(h.damage, h.accuracy, false, false, `${owner.kind}.hook`);
        }
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
        soundEngine.playCleaverSlash();
        spawnFloatingText(world, p.x, p.y - 24, 'HOOKED!', '#FCA5A5', 1.12);
        spawnExplosionParticles(world, p.x, p.y, '#FCA5A5', 10);
        continue;
      }

      if (
        h.traveled >= h.maxRange ||
        h.x < 16 ||
        h.x > WORLD_W - 16 ||
        h.y < 16 ||
        h.y > WORLD_H - 16
      ) {
        h.state = 'retracting';
      }
    } else if (h.state === 'pulling') {
      h.pullTimer -= dt;
      const dxO = owner.x - p.x;
      const dyO = owner.y - p.y;
      const distO = Math.hypot(dxO, dyO) || 1;
      const stopDist = owner.radius + 54;
      if (distO > stopDist) {
        const pullStep = Math.min(distO - stopDist, 700 * dt);
        p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dxO / distO) * pullStep));
        p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dyO / distO) * pullStep));
        p.vx *= 0.55;
        p.vy *= 0.55;
      }
      h.x = p.x;
      h.y = p.y;
      if (h.pullTimer <= 0 || distO <= stopDist + 4) {
        world.activeHooks.splice(i, 1);
      }
    } else {
      const dxO = owner.x - h.x;
      const dyO = owner.y - h.y;
      const distO = Math.hypot(dxO, dyO) || 1;
      const retractStep = 1120 * dt;
      if (distO <= owner.radius + 14 || distO <= retractStep) {
        world.activeHooks.splice(i, 1);
      } else {
        h.x += (dxO / distO) * retractStep;
        h.y += (dyO / distO) * retractStep;
      }
    }
  }
}

export function updateBossBeams(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.bossBeams.length === 0) return;
  const p = world.player;

  for (let i = world.bossBeams.length - 1; i >= 0; i -= 1) {
    const beam = world.bossBeams[i];
    const owner = world.enemies.find((e) => e.id === beam.ownerEnemyId && e.hp > 0);
    if (!owner) {
      world.bossBeams.splice(i, 1);
      continue;
    }

    beam.age += dt;
    if (beam.age >= beam.duration) {
      world.bossBeams.splice(i, 1);
      continue;
    }

    const t = Math.max(0, Math.min(1, beam.age / Math.max(0.05, beam.duration)));
    beam.x = owner.x + beam.originOffsetX;
    beam.y = owner.y + beam.originOffsetY;
    beam.angle = beam.sweepStartAngle + (beam.sweepEndAngle - beam.sweepStartAngle) * t;

    const dxB = Math.cos(beam.angle);
    const dyB = Math.sin(beam.angle);

    // Ambient plasma/magma sparks shedding along the live beam
    if (Math.random() < dt * 28) {
      const dist = 36 + Math.random() * Math.min(beam.length - 40, 620);
      const side = (Math.random() - 0.5) * 2 * beam.halfWidth;
      const sx = beam.x + dxB * dist - dyB * side;
      const sy = beam.y + dyB * dist + dxB * side;
      spawnParticle(
        world,
        sx,
        sy,
        dxB * 140 + (Math.random() - 0.5) * 90,
        dyB * 140 + (Math.random() - 0.5) * 90,
        beam.style === 'magma_furnace' ? 3.2 : 2.6,
        0.22,
        beam.style === 'magma_furnace'
          ? '#FEF08A'
          : beam.style === 'void_astrolabe'
            ? Math.random() < 0.5
              ? '#FDE68A'
              : '#DDD6FE'
            : '#FCA5A5',
        0.92,
        'spark'
      );
    }

    // Smoothly ramp active collision width in during first 0.08s and out during final 0.08s
    const fadeIn = Math.min(1, beam.age / 0.08);
    const fadeOut = Math.min(1, (beam.duration - beam.age) / 0.08);
    const widthScale = Math.min(fadeIn, fadeOut);
    if (widthScale < 0.45 || p.invulnTimer > 0) continue;

    // Exact segment distance from beam centerline to Barnaby's fuselage core and wings
    const endX = beam.x + dxB * beam.length;
    const endY = beam.y + dyB * beam.length;
    if (segmentHitsPlayerHitbox(p, beam.x, beam.y, endX, endY, beam.halfWidth * 0.88 * widthScale)) {
      damagePlayer(beam.damage, beam.accuracy, true, true, `${owner.kind}.beam`);
    }
  }
}

/**
 * Resolves Volatile Elites Bounty mutator death blasts (crimson telegraph -> AoE ring + radial ember volley).
 */
export function updateVolatileBlasts(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.volatileBlasts.length === 0) return;
  const p = world.player;

  for (let i = world.volatileBlasts.length - 1; i >= 0; i -= 1) {
    const v = world.volatileBlasts[i];
    v.age += dt;
    if (v.age >= v.duration) {
      world.volatileBlasts.splice(i, 1);
      spawnBlastRing(world, v.x, v.y, v.radius, '#EF4444', false);
      spawnExplosionParticles(world, v.x, v.y, '#FCA5A5', 16);
      soundEngine.playAirburstPop();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 5.5);

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, v.x, v.y) <= v.radius) {
        damagePlayer(v.damage, v.accuracy, true, false, 'volatile_elite');
      }

      const shrapnelCount = v.shrapnelCount ?? 0;
      if (shrapnelCount > 0) {
        const baseAngle = v.shrapnelAngleOffset ?? 0;
        const speed = v.shrapnelSpeed ?? 225;
        const shrapnelDamage = Math.max(1, v.shrapnelDamage ?? Math.round(v.damage * 0.72));
        for (let s = 0; s < shrapnelCount; s += 1) {
          const ang = baseAngle + (s / shrapnelCount) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            v.x,
            v.y,
            ang,
            speed,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            { damage: shrapnelDamage, accuracy: v.accuracy, isHeavy: false, isBoss: false },
            4.2,
            undefined,
            undefined,
            false,
            undefined
          );
        }
      }
    }
  }
}

export function isPointInSanctuary(
  z: SanctuaryZoneHazard,
  px: number,
  py: number
): boolean {
  const dx = px - z.x;
  const dy = py - z.y;
  const dist = Math.hypot(dx, dy);
  if (z.kind === 'ring') {
    return dist <= z.radius + PLAYER_HITBOX_RADIUS * 0.5;
  }
  // Rotating safe sector anchored to Nyx (outside her core hull)
  if (dist < z.innerExclusionRadius) return false;
  const ang = Math.atan2(dy, dx);
  let diff = ang - z.sectorAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= z.sectorHalfAngle + 0.04;
}

/**
 * Updates Arch-Baroness Nyx's Phase-Transition Sanctuary Zones (Safe Ring & Rotating Safe Sector).
 * During telegraphSec, the safe pocket locks in visually so Barnaby can fly inside; afterward,
 * periodic Eclipse pulses strike any airspace outside the Sanctuary.
 */
export function updateSanctuaryZones(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.sanctuaryZones.length === 0) return;
  const p = world.player;

  for (let i = world.sanctuaryZones.length - 1; i >= 0; i -= 1) {
    const z = world.sanctuaryZones[i];
    const owner = world.enemies.find((e) => e.id === z.ownerEnemyId && e.hp > 0);
    if (!owner) {
      world.sanctuaryZones.splice(i, 1);
      continue;
    }

    z.age += dt;
    if (z.age >= z.duration) {
      world.sanctuaryZones.splice(i, 1);
      continue;
    }

    if (z.kind === 'sector') {
      z.x = owner.x;
      z.y = owner.y;
      if (z.age >= z.telegraphSec) {
        z.sectorAngle += z.rotationSpeed * dt;
      }
    }

    // Ambient golden sanctuary motes inside the safe pocket
    if (Math.random() < dt * 18) {
      if (z.kind === 'ring') {
        const a = Math.random() * Math.PI * 2;
        const r = z.radius * (0.76 + Math.random() * 0.24);
        spawnParticle(
          world,
          z.x + Math.cos(a) * r,
          z.y + Math.sin(a) * r,
          -Math.cos(a) * 18,
          -Math.sin(a) * 18 - 14,
          2.3,
          0.36,
          Math.random() < 0.35 ? '#FDE68A' : '#6EE7B7',
          0.92,
          'spark'
        );
      } else {
        const a = z.sectorAngle + (Math.random() - 0.5) * z.sectorHalfAngle * 1.9;
        const r = z.innerExclusionRadius + 45 + Math.random() * 440;
        spawnParticle(
          world,
          z.x + Math.cos(a) * r,
          z.y + Math.sin(a) * r,
          (Math.random() - 0.5) * 20,
          -18,
          2.3,
          0.34,
          Math.random() < 0.35 ? '#FDE68A' : '#6EE7B7',
          0.92,
          'spark'
        );
      }
    }

    if (z.age < z.telegraphSec) continue;

    // Ambient crackling void embers outside the safe zone while Eclipse AoE is active
    if (Math.random() < dt * 24) {
      const bounds = world.arenaBounds;
      const vx = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
      const vy = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
      if (!isPointInSanctuary(z, vx, vy)) {
        const ang = Math.atan2(vy - owner.y, vx - owner.x);
        spawnParticle(
          world,
          vx,
          vy,
          Math.cos(ang) * 75,
          Math.sin(ang) * 75,
          2.6,
          0.32,
          Math.random() < 0.4 ? '#F472B6' : '#C084FC',
          0.9,
          'spark'
        );
      }
    }

    z.pulseAccum += dt;
    if (z.pulseAccum >= z.pulseInterval) {
      z.pulseAccum -= z.pulseInterval;
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.2);
      spawnBlastRing(world, owner.x, owner.y, 260, '#C084FC', false);
      if (p.invulnTimer <= 0 && !isPointInSanctuary(z, p.x, p.y)) {
        const src = `${z.ownerKind ?? owner.kind}.sanctuary`;
        damagePlayer(z.damage, z.accuracy, true, true, src);
        spawnBlastRing(world, p.x, p.y, 58, '#E879F9', false);
      }
    }
  }
}

/**
 * Updates Leviathan-Cat Charybdis's Abyssal Lantern Lure & Notched Ring-Gate hazards.
 * During telegraphSec, applies a gentle radial tug (zero movement slow) and emits bioluminescent
 * sparks; on completion, emits a crisp expanding ring of amber-teal star orbs with a guaranteed 42° safe gap.
 */
export function updateMawLanterns(world: EngineWorldState, dt: number): void {
  if (world.mawLanterns.length === 0) return;
  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.mawLanterns.length - 1; i >= 0; i -= 1) {
    const l = world.mawLanterns[i];
    l.age += dt;
    // M-20+ Abyssal Twin-Lure mutation: rotate the 42° safe notch during early telegraph, then lock cleanly before burst
    if (l.gapRotSpeed && l.age < l.telegraphSec * 0.72) {
      l.gapAngle += l.gapRotSpeed * dt;
    }

    // Gentle radial angler-lure tug (capped strictly at 46 px/s, zero movement slow)
    if (l.age >= 0.18 && l.age < l.telegraphSec) {
      const dx = l.x - p.x;
      const dy = l.y - p.y;
      const dist = Math.hypot(dx, dy);
      const lureRadius = l.radius * 2.15;
      if (dist > 18 && dist <= lureRadius) {
        const falloff = 1 - (dist / lureRadius) * 0.6;
        const pull = Math.min(46, l.pullStrength) * falloff * dt;
        p.x = Math.max(bounds.minX + 24, Math.min(bounds.maxX - 24, p.x + (dx / dist) * pull));
        p.y = Math.max(bounds.minY + 24, Math.min(bounds.maxY - 24, p.y + (dy / dist) * pull));
      }

      if (Math.random() < dt * 12) {
        const a = Math.random() * Math.PI * 2;
        const r = l.radius * (0.45 + Math.random() * 0.65);
        spawnParticle(
          world,
          l.x + Math.cos(a) * r,
          l.y + Math.sin(a) * r,
          -Math.cos(a) * 42,
          -Math.sin(a) * 42,
          2.3,
          0.32,
          Math.random() < 0.5 ? '#2DD4BF' : '#FDE68A',
          0.93,
          'spark'
        );
      }
    }

    if (l.age >= l.telegraphSec) {
      world.mawLanterns.splice(i, 1);
      spawnBlastRing(world, l.x, l.y, l.radius * 1.15, '#2DD4BF', false);
      spawnExplosionParticles(world, l.x, l.y, '#FDE68A', 14);
      soundEngine.playMawSonarPing();

      const atk = {
        damage: l.damage,
        accuracy: l.accuracy,
        isHeavy: false,
        isBoss: true,
      };
      const count = Math.max(12, l.ringBulletCount);
      for (let k = 0; k < count; k += 1) {
        const a = (k / count) * Math.PI * 2;
        let diff = a - l.gapAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        // Preserve a wide, honest navigable gate gap!
        if (Math.abs(diff) <= l.gapHalfAngle) continue;

        spawnEnemyBullet(
          world,
          l.x + Math.cos(a) * 16,
          l.y + Math.sin(a) * 16,
          a,
          l.ringBulletSpeed,
          ENEMY_BULLET_RADII.void_star,
          'void_star',
          atk,
          5.6,
          undefined,
          undefined,
          false,
          'boss_maw_leviathan'
        );
      }
    }
  }
}

/**
 * Updates Leviathan-Cat Charybdis's Lateral or Vertical Maw Jaw-Snap Cross-Barrage telegraph rails.
 * Supports both horizontal flank snaps and M-15+ Trench Undertow vertical top/bottom snaps.
 */
export function updateMawJawRails(world: EngineWorldState, dt: number): void {
  if (world.mawJawRails.length === 0) return;
  const bounds = world.arenaBounds;

  for (let i = world.mawJawRails.length - 1; i >= 0; i -= 1) {
    const rail = world.mawJawRails[i];
    rail.age += dt;
    if (rail.age >= rail.telegraphSec) {
      world.mawJawRails.splice(i, 1);
      soundEngine.playCleaverSlash();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.8);

      const atk = {
        damage: rail.damage,
        accuracy: rail.accuracy,
        isHeavy: true,
        isBoss: true,
      };
      const count = Math.max(3, rail.fangCountPerSide);
      const span = Math.max(48, rail.halfHeight * 1.75);

      if (rail.axis === 'vertical') {
        const cx = rail.x ?? WORLD_W * 0.5;
        for (let s = 0; s < count; s += 1) {
          const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
          const topX = Math.max(
            bounds.minX + 24,
            Math.min(bounds.maxX - 24, cx + frac * span - rail.laneShiftY)
          );
          const botX = Math.max(
            bounds.minX + 24,
            Math.min(bounds.maxX - 24, cx + frac * span + rail.laneShiftY)
          );
          spawnEnemyBullet(
            world,
            topX,
            bounds.minY + 18,
            Math.PI * 0.5,
            rail.fangSpeed,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            atk,
            6.0,
            undefined,
            undefined,
            false,
            'boss_maw_leviathan'
          );
          spawnEnemyBullet(
            world,
            botX,
            bounds.maxY - 18,
            -Math.PI * 0.5,
            rail.fangSpeed,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            atk,
            6.0,
            undefined,
            undefined,
            false,
            'boss_maw_leviathan'
          );
        }
        spawnExplosionParticles(world, cx, bounds.minY + 28, '#2DD4BF', 8);
        spawnExplosionParticles(world, cx, bounds.maxY - 28, '#2DD4BF', 8);
      } else {
        for (let s = 0; s < count; s += 1) {
          const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
          const leftY = Math.max(
            bounds.minY + 24,
            Math.min(bounds.maxY - 14, rail.y + frac * span - rail.laneShiftY)
          );
          const rightY = Math.max(
            bounds.minY + 24,
            Math.min(bounds.maxY - 14, rail.y + frac * span + rail.laneShiftY)
          );

          spawnEnemyBullet(
            world,
            bounds.minX + 18,
            leftY,
            0,
            rail.fangSpeed,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            atk,
            6.0,
            undefined,
            undefined,
            false,
            'boss_maw_leviathan'
          );
          spawnEnemyBullet(
            world,
            bounds.maxX - 18,
            rightY,
            Math.PI,
            rail.fangSpeed,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            atk,
            6.0,
            undefined,
            undefined,
            false,
            'boss_maw_leviathan'
          );
        }

        spawnExplosionParticles(world, bounds.minX + 28, rail.y, '#2DD4BF', 8);
        spawnExplosionParticles(world, bounds.maxX - 28, rail.y, '#2DD4BF', 8);
      }
    }
  }
}

/**
 * Updates Eternal Light Delayed Prism Tripwire Lattices (Choir-Hawk Ragdoll & Arch-Seraph Solarius).
 * Locks twin brass anchor pylons for `telegraphSec`, then ignites a radiant stained-glass beam for `activeSec`.
 */
export function updatePrismTripwires(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.prismTripwires.length === 0) return;
  const p = world.player;

  for (let i = world.prismTripwires.length - 1; i >= 0; i -= 1) {
    const w = world.prismTripwires[i];
    const prevAge = w.age;
    w.age += dt;
    const totalDur = w.telegraphSec + w.activeSec;

    if (prevAge < w.telegraphSec && w.age >= w.telegraphSec) {
      soundEngine.playPrismLock();
      spawnExplosionParticles(world, w.x1, w.y1, '#FEF08A', 5);
      spawnExplosionParticles(world, w.x2, w.y2, '#FEF08A', 5);
    }

    if (w.age >= totalDur) {
      world.prismTripwires.splice(i, 1);
      continue;
    }

    if (w.age >= w.telegraphSec && p.invulnTimer <= 0) {
      const segDx = w.x2 - w.x1;
      const segDy = w.y2 - w.y1;
      const lenSq = segDx * segDx + segDy * segDy;
      if (lenSq > 1) {
        const t = Math.max(
          0,
          Math.min(1, ((p.x - w.x1) * segDx + (p.y - w.y1) * segDy) / lenSq)
        );
        const cx = w.x1 + segDx * t;
        const cy = w.y1 + segDy * t;
        const hitR = w.halfWidth + PLAYER_HITBOX_RADIUS;
        const dSq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        if (dSq <= hitR * hitR) {
          damagePlayer(
            w.damage,
            w.accuracy,
            Boolean(w.isBoss),
            Boolean(w.isBoss),
            `${w.ownerKind ?? 'light_seraph_ragdoll'}.tripwire`
          );
        }
      }
    }
  }
}

/**
 * Updates notched ring-mine hazards (`world.haloMines`): either expands outward to `maxRadius`
 * or implodes inward to `minRadius` while maintaining a readable breach notch (`gapAngle ± gapHalfAngle`).
 */
export function updateHaloMines(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.haloMines.length === 0) return;
  const p = world.player;

  for (let i = world.haloMines.length - 1; i >= 0; i -= 1) {
    const m = world.haloMines[i];
    const isImploding = m.direction === 'implode';
    const isYarn = m.visualStyle === 'yarn_snare' || m.ownerKind === 'calico_bomber';
    const minR = m.minRadius ?? 18;
    const prevAge = m.age;
    m.age += dt;

    if (prevAge < m.telegraphSec && m.age >= m.telegraphSec) {
      if (isYarn) {
        soundEngine.playAirburstPop();
      } else {
        soundEngine.playHaloMineChime();
      }
      spawnBlastRing(
        world,
        m.x,
        m.y,
        isImploding ? m.currentRadius : m.currentRadius + 16,
        isYarn ? '#F59E0B' : '#A9C4F5',
        false
      );
    }

    if (m.age >= m.telegraphSec) {
      m.currentRadius += (isImploding ? -1 : 1) * m.expandSpeed * dt;
      if (p.invulnTimer <= 0) {
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const dist = Math.hypot(dx, dy);
        const inCenterSafe = (m.centerSafeRadius ?? 0) > 0 && dist <= (m.centerSafeRadius ?? 0);
        if (!inCenterSafe && Math.abs(dist - m.currentRadius) <= m.ringThickness * 0.5 + PLAYER_HITBOX_RADIUS) {
          const ang = Math.atan2(dy, dx);
          let diff = ang - m.gapAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) > m.gapHalfAngle) {
            damagePlayer(
              m.damage,
              m.accuracy,
              false,
              Boolean(m.isBoss),
              `${m.ownerKind ?? 'light_oracle_birman'}.halo_mine`
            );
          }
        }
      }
    }

    if (isImploding ? m.currentRadius <= minR : m.currentRadius >= m.maxRadius) {
      if (isImploding) {
        spawnBlastRing(world, m.x, m.y, minR + 14, '#EFE3BC', false);
      }
      world.haloMines.splice(i, 1);
    }
  }
}

/**
 * Updates Arch-Seraph Solarius's Stained-Glass Refractor Prism Pylons.
 * Locks brass cathedral relays into airspace, then refracts aimed prism lances across the player's lane!
 */
export function updatePrismPylons(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.prismPylons.length === 0) return;
  const p = world.player;

  for (let i = world.prismPylons.length - 1; i >= 0; i -= 1) {
    const py = world.prismPylons[i];
    const ownerAlive = world.enemies.some((e) => e.id === py.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.prismPylons.splice(i, 1);
      continue;
    }

    py.age += dt;
    if (!py.fired && py.age >= py.telegraphSec) {
      py.fired = true;
      soundEngine.playPrismLock();
      spawnBlastRing(world, py.x, py.y, 44, '#FEF08A', false);
      spawnExplosionParticles(world, py.x, py.y, '#F5B041', 10);

      // Emit a crisp refracted lance + angled flank refraction from the relay
      const atk = {
        damage: Math.max(8, Math.round(py.damage * 0.72)),
        accuracy: py.accuracy,
        isHeavy: false,
        isBoss: true,
      };
      for (const offset of [-0.24, 0, 0.24]) {
        const a = py.aimAngle + offset;
        spawnEnemyBullet(
          world,
          py.x + Math.cos(a) * 14,
          py.y + Math.sin(a) * 14,
          a,
          248,
          ENEMY_BULLET_RADII.prism_lance,
          'prism_lance',
          atk,
          4.8,
          undefined,
          undefined,
          false,
          'boss_solarius_light'
        );
      }
    }

    // Brief live refracted ray collision along the pylon's locked aim corridor during [telegraphSec, telegraphSec + 0.34s]
    if (
      py.age >= py.telegraphSec &&
      py.age <= py.telegraphSec + 0.34 &&
      p.invulnTimer <= 0
    ) {
      const dxB = Math.cos(py.aimAngle);
      const dyB = Math.sin(py.aimAngle);
      const relX = p.x - py.x;
      const relY = p.y - py.y;
      const proj = Math.max(0, Math.min(920, relX * dxB + relY * dyB));
      const cx = py.x + dxB * proj;
      const cy = py.y + dyB * proj;
      const hitR = 9 + PLAYER_HITBOX_RADIUS;
      if ((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy) <= hitR * hitR) {
        damagePlayer(
          py.damage,
          py.accuracy,
          true,
          true,
          'boss_solarius_light.prism_relay'
        );
      }
    }

    if (py.age >= py.duration) {
      world.prismPylons.splice(i, 1);
    }
  }
}

/**
 * Updates Arch-Seraph Solarius's Phase 3 Crown of Dawn Solar Astrolabe Sundials.
 * Rotates a gilded brass compass reticle during early telegraph, locks cleanly before ignition
 * so safe wedges are unmistakably readable, then fires radial solar spokes along exact line segments.
 */
export function updateSolarSundials(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.solarSundials.length === 0) return;
  const p = world.player;

  for (let i = world.solarSundials.length - 1; i >= 0; i -= 1) {
    const sd = world.solarSundials[i];
    const ownerAlive = world.enemies.some((e) => e.id === sd.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.solarSundials.splice(i, 1);
      continue;
    }

    const prevAge = sd.age;
    sd.age += dt;
    const totalDur = sd.telegraphSec + sd.activeSec;

    // Spin into alignment during the first 68% of telegraph, then lock dead-still for fair dodge reads
    if (sd.age < sd.telegraphSec * 0.68) {
      sd.baseAngle += sd.rotationSpeed * dt;
    }

    if (prevAge < sd.telegraphSec && sd.age >= sd.telegraphSec) {
      sd.fired = true;
      soundEngine.playPrismLock();
      spawnBlastRing(world, sd.x, sd.y, 58, '#FEF08A', false);
      spawnExplosionParticles(world, sd.x, sd.y, '#F5B041', 12);
    }

    if (sd.age >= totalDur) {
      world.solarSundials.splice(i, 1);
      continue;
    }

    if (sd.age >= sd.telegraphSec && p.invulnTimer <= 0) {
      const hitR = sd.halfWidth + PLAYER_HITBOX_RADIUS;
      const hitRSq = hitR * hitR;
      const relX = p.x - sd.x;
      const relY = p.y - sd.y;
      const count = Math.max(2, sd.spokeCount);
      for (let k = 0; k < count; k += 1) {
        const ang = sd.baseAngle + (k / count) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const proj = Math.max(0, Math.min(sd.spokeLength, relX * dx + relY * dy));
        const cx = sd.x + dx * proj;
        const cy = sd.y + dy * proj;
        const dSq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        if (dSq <= hitRSq) {
          damagePlayer(
            sd.damage,
            sd.accuracy,
            true,
            Boolean(sd.isBoss ?? true),
            'boss_solarius_light.solar_sundial'
          );
          break;
        }
      }
    }
  }
}

// ==================== DEEP FINAL MAW & ENDGAME BOUNTY NEW HAZARDS ====================

/**
 * Updates Deep Final Maw (M-11+) Vortex Drift & Sunken Arachne whirlpools.
 * Gently curves Barnaby's flight path and bends slow enemy projectiles tangentially.
 */
export function updateMawVortexes(world: EngineWorldState, dt: number): void {
  if (world.mawVortexes.length === 0) return;
  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.mawVortexes.length - 1; i >= 0; i -= 1) {
    const v = world.mawVortexes[i];
    v.age += dt;
    if (v.age >= v.duration) {
      world.mawVortexes.splice(i, 1);
      continue;
    }

    // Gentle tangential + slight inward drift on Barnaby (capped so movement always wins cleanly)
    const dx = v.x - p.x;
    const dy = v.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14 && dist <= v.radius) {
      const falloff = 1 - (dist / v.radius) * 0.55;
      const nx = dx / dist;
      const ny = dy / dist;
      const tx = -ny * v.dir;
      const ty = nx * v.dir;
      const pushX = (nx * v.pullStrength + tx * v.swirlStrength) * falloff * dt;
      const pushY = (ny * v.pullStrength + ty * v.swirlStrength) * falloff * dt;
      p.x = Math.max(bounds.minX + 24, Math.min(bounds.maxX - 24, p.x + pushX));
      p.y = Math.max(bounds.minY + 24, Math.min(bounds.maxY - 24, p.y + pushY));
    }

    // Gently bend slow enemy projectiles passing through the whirlpool
    for (let bi = 0; bi < ENEMY_BULLET_CAP; bi += 1) {
      const b = world.enemyBullets[bi];
      if (!b.active) continue;
      const bdx = v.x - b.x;
      const bdy = v.y - b.y;
      const bDistSq = bdx * bdx + bdy * bdy;
      if (bDistSq > 196 && bDistSq < v.radius * v.radius) {
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 60 && spd < 310) {
          const bDist = Math.sqrt(bDistSq);
          const falloff = 1 - bDist / v.radius;
          const turnRad = v.dir * 0.85 * falloff * dt;
          const nextAng = Math.atan2(b.vy, b.vx) + turnRad;
          b.angle = nextAng;
          b.vx = Math.cos(nextAng) * spd;
          b.vy = Math.sin(nextAng) * spd;
          b.baseVx = b.vx;
          b.baseVy = b.vy;
        }
      }
    }

    if (Math.random() < dt * 10) {
      const a = Math.random() * Math.PI * 2;
      const r = v.radius * (0.25 + Math.random() * 0.7);
      spawnParticle(
        world,
        v.x + Math.cos(a) * r,
        v.y + Math.sin(a) * r,
        -Math.sin(a) * v.dir * 52,
        Math.cos(a) * v.dir * 52,
        2.1,
        0.38,
        '#38BDF8',
        0.95,
        'spark'
      );
    }
  }
}

/**
 * Updates Deep Final Maw (M-11+) optional Siren Beacon Trench Relays.
 * Flying within triggerRadius for 1.1s awakens the beacon (handled by engine to spawn ambush + double Shards).
 */
export function updateSirenBeacons(world: EngineWorldState, dt: number): void {
  if (world.sirenBeacons.length === 0) return;
  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.sirenBeacons.length - 1; i >= 0; i -= 1) {
    const b = world.sirenBeacons[i];
    if (b.state === 'awakened' || b.state === 'expired') {
      world.sirenBeacons.splice(i, 1);
      continue;
    }
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < bounds.minX + 110 || b.x > bounds.maxX - 110) b.vx = -b.vx;
    if (b.y < bounds.minY + 130 || b.y > bounds.maxY - 190) b.vy = -b.vy;

    if (b.age >= b.maxAge) {
      b.state = 'expired';
      spawnFloatingText(world, b.x, b.y - 16, 'SIREN RELAY DRIFTED AWAY', '#94A3B8', 0.95);
      world.sirenBeacons.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(p.x - b.x, p.y - b.y);
    if (dist <= b.triggerRadius) {
      b.state = 'charging';
      b.chargeSec += dt;
      if (b.chargeSec >= 1.1) {
        b.state = 'awakened';
        world.mawSirenTriggered = true;
        soundEngine.playMawSonarPing();
        soundEngine.playBossHorn();
        spawnBlastRing(world, b.x, b.y, 130, '#F59E0B', false);
        spawnExplosionParticles(world, b.x, b.y, '#FDE047', 18);
        spawnFloatingText(
          world,
          b.x,
          b.y - 24,
          'SIREN AWAKENED · 2× FLOOR SHARDS & ELITE AMBUSH!',
          '#FDE047',
          1.25
        );
      }
    } else {
      b.state = 'drifting';
      b.chargeSec = Math.max(0, b.chargeSec - dt * 0.5);
    }
  }
}

/**
 * Updates Endgame Bounty EMP Squall sweeping lightning walls.
 * Threading the copper safe gap restores ES + grants 3.5s EMP Overcharge;
 * clipping the live arc deals moderate damage & applies 1.4s cadence jam.
 */
export function updateEmpSqualls(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.empJamTimer > 0) {
    world.empJamTimer = Math.max(0, world.empJamTimer - dt);
  }
  if (world.empOverchargeTimer > 0) {
    world.empOverchargeTimer = Math.max(0, world.empOverchargeTimer - dt);
  }
  if (world.empSqualls.length === 0) return;

  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.empSqualls.length - 1; i >= 0; i -= 1) {
    const sq = world.empSqualls[i];
    const isCardWall = sq.style === 'card_wall';
    if (isCardWall && sq.ownerEnemyId !== undefined) {
      const owner = world.enemies.find(
        (e) => e.id === sq.ownerEnemyId && e.hp > 0 && !e.pendingRemoval
      );
      if (!owner) {
        world.empSqualls.splice(i, 1);
        if (!hasActiveCardTableAttack(world)) releaseCardTableAttackLock(world);
        continue;
      }
    }

    sq.age += dt;
    if (sq.age < sq.telegraphSec) continue;

    sq.pos += sq.speed * dt;
    const lo = sq.axis === 'horizontal' ? bounds.minY : bounds.minX;
    const hi = sq.axis === 'horizontal' ? bounds.maxY : bounds.maxX;
    const exitPad = isCardWall ? 24 : 48;
    const done = sq.speed >= 0 ? sq.pos > hi + exitPad : sq.pos < lo - exitPad;
    if (done) {
      world.empSqualls.splice(i, 1);
      if (isCardWall && !hasActiveCardTableAttack(world)) {
        releaseCardTableAttackLock(world);
      }
      continue;
    }

    if (!sq.triggeredPlayer) {
      const playerAxisCoord = sq.axis === 'horizontal' ? p.y : p.x;
      const playerPerpCoord = sq.axis === 'horizontal' ? p.x : p.y;
      if (Math.abs(playerAxisCoord - sq.pos) <= sq.halfThickness + PLAYER_HITBOX_RADIUS) {
        const inGap = Math.abs(playerPerpCoord - sq.gapCenter) <= sq.gapHalfWidth;
        if (isCardWall) {
          // Card wall: pure damage hazard outside the gap, hits at most once, no EMP side effects.
          if (!inGap && p.invulnTimer <= 0) {
            sq.triggeredPlayer = true;
            soundEngine.playRailSnap();
            damagePlayer(sq.damage, sq.accuracy, false, false, sq.sourceLabel ?? 'card_bouncer.wall');
          }
        } else {
          sq.triggeredPlayer = true;
          if (inGap) {
            // Clean thread through copper grounding gap: ES boost + Overcharge!
            if (p.maxShield > 0) {
              p.shield = Math.min(p.maxShield, p.shield + Math.max(20, Math.round(p.maxShield * 0.25)));
              p.esDelayTimer = 0;
              p.shieldFlash = 0.35;
            }
            world.empOverchargeTimer = Math.max(world.empOverchargeTimer, 3.6);
            soundEngine.playEscrowUnlock();
            spawnBlastRing(world, p.x, p.y, 68, '#22D3EE', true);
            spawnFloatingText(world, p.x, p.y - 26, 'GROUNDED! +20% OVERCHARGE', '#22D3EE', 1.05);
          } else if (p.invulnTimer <= 0) {
            world.empJamTimer = Math.max(world.empJamTimer, 1.35);
            soundEngine.playShot('arc');
            damagePlayer(sq.damage, sq.accuracy, false, false, 'bounty.emp_squall');
            spawnFloatingText(world, p.x, p.y - 26, 'EMP JAM!', '#F43F5E', 1.05);
          }
        }
      }
    }
  }
}

export const CARD_TABLE_GAP_SEC = 0.6;
export const CARD_WIRE_MIN_WARN_DIST = 180;

/** True while any Rook-pack big attack (warning or live wire, card wall, or dealer lanes) is in play. */
export function hasActiveCardTableAttack(world: EngineWorldState): boolean {
  if (world.cardDealerLanes.length > 0) return true;
  for (let i = 0; i < world.empSqualls.length; i += 1) {
    if (world.empSqualls[i].style === 'card_wall') return true;
  }
  for (let i = 0; i < world.twinLinkConduits.length; i += 1) {
    const link = world.twinLinkConduits[i];
    if (link.style === 'card_wire' && (link.phase === 'warning' || link.phase === 'live')) {
      return true;
    }
  }
  return false;
}

/** True when no Rook-pack big attack is active and the 0.6s gap since the previous one has elapsed. */
export function canStartCardTableAttack(world: EngineWorldState): boolean {
  return !hasActiveCardTableAttack(world) && world.cardTableCooldown <= 0 && world.moonEclipses.length === 0;
}

/** Starts the 0.6s cooldown between Rook-pack big attacks. */
export function releaseCardTableAttackLock(world: EngineWorldState): void {
  world.cardTableCooldown = Math.max(world.cardTableCooldown, CARD_TABLE_GAP_SEC);
}

/** Immediately removes any card-table attacks owned by a dying enemy and releases the shared lock. */
export function cleanupCardTableAttacksForOwner(world: EngineWorldState, ownerId: number): void {
  for (let i = world.twinLinkConduits.length - 1; i >= 0; i -= 1) {
    const link = world.twinLinkConduits[i];
    if (link.style !== 'card_wire') continue;
    if (link.enemyAId === ownerId || link.enemyBId === ownerId) {
      const heldLock = link.phase === 'warning' || link.phase === 'live';
      world.twinLinkConduits.splice(i, 1);
      if (heldLock) releaseCardTableAttackLock(world);
    }
  }
  for (let i = world.empSqualls.length - 1; i >= 0; i -= 1) {
    const sq = world.empSqualls[i];
    if (sq.style === 'card_wall' && sq.ownerEnemyId === ownerId) {
      world.empSqualls.splice(i, 1);
      releaseCardTableAttackLock(world);
    }
  }
  for (let i = world.cardDealerLanes.length - 1; i >= 0; i -= 1) {
    if (world.cardDealerLanes[i].ownerEnemyId === ownerId) {
      world.cardDealerLanes.splice(i, 1);
      releaseCardTableAttackLock(world);
    }
  }
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function clampCoord(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Updates Endgame Bounty Twin-Link Conduits and Card Partner wires (cat-to-cat or cat-to-chip).
 */
export function updateTwinLinkConduits(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.twinLinkConduits.length === 0) return;
  const p = world.player;
  const ab = world.arenaBounds;

  for (let i = world.twinLinkConduits.length - 1; i >= 0; i -= 1) {
    const link = world.twinLinkConduits[i];
    if (link.style === 'card_wire') {
      const eA = world.enemies.find((e) => e.id === link.enemyAId && e.hp > 0 && !e.pendingRemoval);
      const eB =
        link.enemyBId >= 0
          ? world.enemies.find((e) => e.id === link.enemyBId && e.hp > 0 && !e.pendingRemoval)
          : undefined;
      if (!eA || (link.enemyBId >= 0 && !eB) || (link.enemyBId < 0 && !link.chip)) {
        const heldLock = link.phase === 'warning' || link.phase === 'live';
        world.twinLinkConduits.splice(i, 1);
        if (heldLock) releaseCardTableAttackLock(world);
        continue;
      }

      const slackSec = link.openingSlackSec ?? link.slackSec ?? 2.2;
      const warningSec = link.warningSec ?? 0.7;
      const liveSec = link.liveSec ?? 1.6;
      const maxLength = link.maxLength ?? 280;
      const sweepSpeed = link.sweepSpeed ?? 110;
      const phase = link.phase ?? 'slack';

      link.age += dt;
      link.phaseTimer = (link.phaseTimer ?? 0) + dt;

      // Update floating poker chip position when solo.
      if (!eB && link.chip) {
        const chip = link.chip;
        const desiredSpan = Math.min(240, maxLength - 20);
        if (phase === 'slack') {
          const toPlayerX = p.x - eA.x;
          const toPlayerY = p.y - eA.y;
          const d = Math.hypot(toPlayerX, toPlayerY) || 1;
          // Pick the perpendicular side that stays closest to the chip's current side (no cross-through on orbitDir flips).
          const p1x = -toPlayerY / d;
          const p1y = toPlayerX / d;
          const curDot = (chip.x - eA.x) * p1x + (chip.y - eA.y) * p1y;
          let side = Math.abs(curDot) > 10 ? (curDot >= 0 ? 1 : -1) : eA.orbitDir >= 0 ? 1 : -1;
          let tx = eA.x + p1x * side * desiredSpan;
          let ty = eA.y + p1y * side * desiredSpan;
          if (tx < ab.minX + 54 || tx > ab.maxX - 54 || ty < ab.minY + 54 || ty > ab.maxY - 54) {
            side = -side;
            tx = eA.x + p1x * side * desiredSpan;
            ty = eA.y + p1y * side * desiredSpan;
          }
          tx = clampCoord(tx, ab.minX + 44, ab.maxX - 44);
          ty = clampCoord(ty, ab.minY + 44, ab.maxY - 44);
          const follow = Math.min(1, 5.5 * dt);
          chip.vx = (tx - chip.x) * 4.2;
          chip.vy = (ty - chip.y) * 4.2;
          chip.x += (tx - chip.x) * follow;
          chip.y += (ty - chip.y) * follow;
        } else if (phase === 'warning') {
          // Glide gently in sync with eA while keeping separation in [200, maxLength] and >= 180px from player.
          chip.x = clampCoord(chip.x + eA.vx * dt, ab.minX + 38, ab.maxX - 38);
          chip.y = clampCoord(chip.y + eA.vy * dt, ab.minY + 38, ab.maxY - 38);
          const dx = chip.x - eA.x;
          const dy = chip.y - eA.y;
          const sep = Math.hypot(dx, dy) || 1;
          if (sep > maxLength) {
            chip.x = clampCoord(eA.x + (dx / sep) * maxLength, ab.minX + 38, ab.maxX - 38);
            chip.y = clampCoord(eA.y + (dy / sep) * maxLength, ab.minY + 38, ab.maxY - 38);
          } else if (sep < 190) {
            chip.x = clampCoord(eA.x + (dx / sep) * 190, ab.minX + 38, ab.maxX - 38);
            chip.y = clampCoord(eA.y + (dy / sep) * 190, ab.minY + 38, ab.maxY - 38);
          }
          const pdx = chip.x - p.x;
          const pdy = chip.y - p.y;
          const pDist = Math.hypot(pdx, pdy) || 1;
          if (pDist < CARD_WIRE_MIN_WARN_DIST) {
            chip.x = clampCoord(p.x + (pdx / pDist) * CARD_WIRE_MIN_WARN_DIST, ab.minX + 38, ab.maxX - 38);
            chip.y = clampCoord(p.y + (pdy / pDist) * CARD_WIRE_MIN_WARN_DIST, ab.minY + 38, ab.maxY - 38);
          }
          chip.vx = eA.vx;
          chip.vy = eA.vy;
        } else if (phase === 'live') {
          const svx = (link.sweepDx ?? 0) * sweepSpeed;
          const svy = (link.sweepDy ?? 1) * sweepSpeed;
          chip.vx = svx;
          chip.vy = svy;
          chip.x = clampCoord(chip.x + svx * dt, ab.minX + 34, ab.maxX - 34);
          chip.y = clampCoord(chip.y + svy * dt, ab.minY + 34, ab.maxY - 34);
        }
      }

      // Elite Card Partner: turn the live wire around its moving midpoint at 0.8 rad/s.
      if (phase === 'live' && link.spinSpeed && Math.abs(link.spinSpeed) > 1e-4) {
        const curBx = eB ? eB.x : link.chip!.x;
        const curBy = eB ? eB.y : link.chip!.y;
        const mx = (eA.x + curBx) * 0.5;
        const my = (eA.y + curBy) * 0.5;
        const hx = (curBx - eA.x) * 0.5;
        const hy = (curBy - eA.y) * 0.5;
        const dTheta = link.spinSpeed * dt;
        const cos = Math.cos(dTheta);
        const sin = Math.sin(dTheta);
        const nhx = hx * cos - hy * sin;
        const nhy = hx * sin + hy * cos;
        eA.x = clampCoord(mx - nhx, ab.minX + 34, ab.maxX - 34);
        eA.y = clampCoord(my - nhy, ab.minY + 34, ab.maxY - 34);
        if (eB) {
          eB.x = clampCoord(mx + nhx, ab.minX + 34, ab.maxX - 34);
          eB.y = clampCoord(my + nhy, ab.minY + 34, ab.maxY - 34);
        } else if (link.chip) {
          link.chip.x = clampCoord(mx + nhx, ab.minX + 34, ab.maxX - 34);
          link.chip.y = clampCoord(my + nhy, ab.minY + 34, ab.maxY - 34);
        }
      }

      // Enforce maxLength between endpoints during warning and live.
      if (phase === 'warning' || phase === 'live') {
        const bx = eB ? eB.x : link.chip!.x;
        const by = eB ? eB.y : link.chip!.y;
        const dx = bx - eA.x;
        const dy = by - eA.y;
        const sep = Math.hypot(dx, dy);
        if (sep > maxLength && sep > 1e-6) {
          const excess = sep - maxLength;
          const ux = dx / sep;
          const uy = dy / sep;
          if (eB) {
            eA.x = clampCoord(eA.x + ux * excess * 0.5, ab.minX + 34, ab.maxX - 34);
            eA.y = clampCoord(eA.y + uy * excess * 0.5, ab.minY + 34, ab.maxY - 34);
            eB.x = clampCoord(eB.x - ux * excess * 0.5, ab.minX + 34, ab.maxX - 34);
            eB.y = clampCoord(eB.y - uy * excess * 0.5, ab.minY + 34, ab.maxY - 34);
          } else if (link.chip) {
            link.chip.x = clampCoord(eA.x + ux * maxLength, ab.minX + 34, ab.maxX - 34);
            link.chip.y = clampCoord(eA.y + uy * maxLength, ab.minY + 34, ab.maxY - 34);
          }
        }
      }

      const ax = eA.x;
      const ay = eA.y;
      const bx = eB ? eB.x : link.chip!.x;
      const by = eB ? eB.y : link.chip!.y;
      const segDist = pointToSegmentDistance(p.x, p.y, ax, ay, bx, by);
      const sep = Math.hypot(bx - ax, by - ay);
      const bothInside =
        ax >= ab.minX + 20 &&
        ax <= ab.maxX - 20 &&
        ay >= ab.minY + 20 &&
        ay <= ab.maxY - 20 &&
        bx >= ab.minX + 20 &&
        bx <= ab.maxX - 20 &&
        by >= ab.minY + 20 &&
        by <= ab.maxY - 20;

      if (phase === 'slack') {
        const readyByDist = segDist >= CARD_WIRE_MIN_WARN_DIST && (segDist <= 260 || link.phaseTimer >= slackSec + 1.0);
        const readyBySpan = sep >= 140 && sep <= maxLength + 45;
        if (link.phaseTimer >= slackSec && bothInside && readyByDist && readyBySpan && canStartCardTableAttack(world)) {
          link.phase = 'warning';
          link.phaseTimer = 0;
          link.hasHitPlayer = false;
          // Lock broadside sweep direction toward player.
          const mx = (ax + bx) * 0.5;
          const my = (ay + by) * 0.5;
          const wdx = bx - ax;
          const wdy = by - ay;
          const wlen = Math.hypot(wdx, wdy) || 1;
          let nx = -wdy / wlen;
          let ny = wdx / wlen;
          if ((p.x - mx) * nx + (p.y - my) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          link.sweepDx = nx;
          link.sweepDy = ny;
          if (!link.warningSoundPlayed) {
            link.warningSoundPlayed = true;
            soundEngine.playThermalCharge();
          }
        }
      } else if (phase === 'warning') {
        // Keep sweep normal aligned perpendicular toward player while tightening.
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        const wdx = bx - ax;
        const wdy = by - ay;
        const wlen = Math.hypot(wdx, wdy) || 1;
        let nx = -wdy / wlen;
        let ny = wdx / wlen;
        if ((p.x - mx) * nx + (p.y - my) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        link.sweepDx = nx;
        link.sweepDy = ny;

        if (link.phaseTimer >= warningSec) {
          link.phase = 'live';
          link.phaseTimer = 0;
          link.hasHitPlayer = false;
          if (!link.liveSoundPlayed) {
            link.liveSoundPlayed = true;
            soundEngine.playShot('beam');
          }
        }
      } else if (phase === 'live') {
        if (!link.hasHitPlayer && p.invulnTimer <= 0) {
          if (segmentHitsPlayerHitbox(p, ax, ay, bx, by, 7)) {
            link.hasHitPlayer = true;
            soundEngine.playShot('arc');
            damagePlayer(link.damage, link.accuracy, false, false, link.sourceLabel ?? 'card_partner.wire');
          }
        }
        if (link.phaseTimer >= liveSec) {
          link.openingSlackSec = undefined;
          link.phase = 'slack';
          link.phaseTimer = 0;
          link.hasHitPlayer = false;
          link.warningSoundPlayed = false;
          link.liveSoundPlayed = false;
          eA.cardShotFired = false;
          if (eB) eB.cardShotFired = false;
          releaseCardTableAttackLock(world);
        }
      }
      continue;
    }

    const eA = world.enemies.find((e) => e.id === link.enemyAId && e.hp > 0);
    const eB = world.enemies.find((e) => e.id === link.enemyBId && e.hp > 0);
    if (!eA || !eB) {
      world.twinLinkConduits.splice(i, 1);
      continue;
    }

    link.age += dt;
    if (link.hitCooldown > 0) {
      link.hitCooldown = Math.max(0, link.hitCooldown - dt);
    }

    if (link.age >= link.telegraphSec && link.hitCooldown <= 0 && p.invulnTimer <= 0) {
      if (segmentHitsPlayerHitbox(p, eA.x, eA.y, eB.x, eB.y, 7)) {
        link.hitCooldown = 0.55;
        soundEngine.playShot('arc');
        damagePlayer(link.damage, link.accuracy, false, false, 'bounty.twin_link');
      }
    }
  }
}

/**
 * Updates Card Dealer three-card / five-card monte lanes and Queenie Vance's Find the Lady,
 * and ticks the shared Rook-pack big-attack cooldown.
 */
export function updateCardDealerLanes(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (!hasActiveCardTableAttack(world) && world.cardTableCooldown > 0) {
    world.cardTableCooldown = Math.max(0, world.cardTableCooldown - dt);
  }
  if (world.cardDealerLanes.length === 0) return;

  const p = world.player;

  for (let i = world.cardDealerLanes.length - 1; i >= 0; i -= 1) {
    const h = world.cardDealerLanes[i];
    const owner = world.enemies.find(
      (e) => e.id === h.ownerEnemyId && e.hp > 0 && !e.pendingRemoval
    );
    if (!owner) {
      world.cardDealerLanes.splice(i, 1);
      releaseCardTableAttackLock(world);
      continue;
    }

    h.age += dt;
    const nx = -h.dirY;
    const ny = h.dirX;
    const playerPerp = (p.x - h.originX) * nx + (p.y - h.originY) * ny;

    if (h.findTheLady) {
      const ftl = h.findTheLady;
      // Apply completed swaps in order so lane.offset always reflects swapped positions cleanly.
      while (
        ftl.swapsApplied < ftl.swaps.length &&
        h.age >= ftl.peekSec + (ftl.swapsApplied + 1) * ftl.swapSec
      ) {
        const [a, b] = ftl.swaps[ftl.swapsApplied];
        const tmp = h.lanes[a].offset;
        h.lanes[a].offset = h.lanes[b].offset;
        h.lanes[b].offset = tmp;
        ftl.swapsApplied += 1;
        soundEngine.playRailSnap();
      }
      const swapsEnd = ftl.peekSec + ftl.swaps.length * ftl.swapSec;
      const glintStart = swapsEnd + Math.max(0, ftl.settleSec - ftl.glintSec);
      if (!h.revealed && h.age >= swapsEnd) {
        // Swaps finished: a watchful player now knows where the live lane settled.
        h.revealed = true;
      }
      if (!h.revealSoundPlayed && h.age >= glintStart) {
        h.revealSoundPlayed = true;
        soundEngine.playThermalCharge();
      }
      const strikeStart = swapsEnd + ftl.settleSec;
      const strikeEnd = strikeStart + h.strikeSec;
      if (h.age >= strikeStart && h.age < strikeEnd) {
        if (!h.strikeSoundPlayed) {
          h.strikeSoundPlayed = true;
          soundEngine.playShot('beam');
        }
        if (!h.hasHitPlayer && p.invulnTimer <= 0) {
          const hitHalfW = h.laneWidth * 0.5 + PLAYER_HITBOX_RADIUS;
          const hit = h.lanes.some(
            (lane) => lane.isLive && Math.abs(playerPerp - lane.offset) <= hitHalfW
          );
          if (hit) {
            h.hasHitPlayer = true;
            damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
          }
        }
      }
      if (h.age >= strikeEnd) {
        world.cardDealerLanes.splice(i, 1);
        releaseCardTableAttackLock(world);
      }
      continue;
    }

    // Standard / Elite reveal beat: choose live lane(s) honestly at Reveal (60% includes player's own lane).
    if (!h.revealed && h.age >= h.dealSec) {
      h.revealed = true;
      const halfW = h.laneWidth * 0.5;
      const playerLaneIdx = h.lanes.findIndex((lane) => Math.abs(playerPerp - lane.offset) <= halfW);
      const wantLive = Math.min(h.lanes.length, Math.max(1, h.liveCount ?? 1));
      const chosen = new Set<number>();

      if (wantLive === 2 && h.lanes.length >= 3) {
        // Elite 5-lane hand: two live lanes, NEVER next to each other.
        const allPairs: Array<[number, number]> = [];
        for (let a = 0; a < h.lanes.length; a += 1) {
          for (let b = a + 2; b < h.lanes.length; b += 1) {
            allPairs.push([a, b]);
          }
        }
        let pool = allPairs;
        if (playerLaneIdx >= 0) {
          const withPlayer = allPairs.filter(([a, b]) => a === playerLaneIdx || b === playerLaneIdx);
          const withoutPlayer = allPairs.filter(([a, b]) => a !== playerLaneIdx && b !== playerLaneIdx);
          if (Math.random() < 0.6 && withPlayer.length > 0) {
            pool = withPlayer;
          } else if (withoutPlayer.length > 0) {
            pool = withoutPlayer;
          }
        }
        const [a, b] = pool[Math.floor(Math.random() * pool.length)];
        chosen.add(a);
        chosen.add(b);
      } else {
        let liveIdx: number;
        if (playerLaneIdx >= 0 && h.lanes.length > 1) {
          if (Math.random() < 0.6) {
            liveIdx = playerLaneIdx;
          } else {
            const others: number[] = [];
            for (let k = 0; k < h.lanes.length; k += 1) {
              if (k !== playerLaneIdx) others.push(k);
            }
            liveIdx = others[Math.floor(Math.random() * others.length)];
          }
        } else {
          liveIdx = Math.floor(Math.random() * h.lanes.length);
        }
        chosen.add(liveIdx);
      }

      for (let k = 0; k < h.lanes.length; k += 1) {
        h.lanes[k].isLive = chosen.has(k);
      }
      if (!h.revealSoundPlayed) {
        h.revealSoundPlayed = true;
        soundEngine.playThermalCharge();
      }
    }

    const strikeStart = h.dealSec + h.revealSec;
    const strikeEnd = strikeStart + h.strikeSec;
    if (h.age >= strikeStart && h.age < strikeEnd) {
      if (!h.strikeSoundPlayed) {
        h.strikeSoundPlayed = true;
        soundEngine.playShot('beam');
      }
      if (!h.hasHitPlayer && p.invulnTimer <= 0) {
        const hitHalfW = h.laneWidth * 0.5 + PLAYER_HITBOX_RADIUS;
        const hit = h.lanes.some(
          (lane) => lane.isLive && Math.abs(playerPerp - lane.offset) <= hitHalfW
        );
        if (hit) {
          h.hasHitPlayer = true;
          damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
        }
      }
    }

    if (h.age >= strikeEnd) {
      world.cardDealerLanes.splice(i, 1);
      releaseCardTableAttackLock(world);
    }
  }
}

/**
 * Updates Endgame Bounty Black-Market Heist mid-stage crimson Signal Flare.
 * Flying inside for 0.85s activates Double-or-Nothing (handled in engine).
 */
export function updateHeistFlares(world: EngineWorldState, dt: number): void {
  if (world.heistFlares.length === 0) return;
  const p = world.player;

  for (let i = world.heistFlares.length - 1; i >= 0; i -= 1) {
    const f = world.heistFlares[i];
    if (f.state !== 'active') {
      world.heistFlares.splice(i, 1);
      continue;
    }
    f.age += dt;
    if (f.age >= f.maxAge) {
      f.state = 'expired';
      spawnFloatingText(world, f.x, f.y - 18, 'HEIST FLARE BURNED OUT', '#94A3B8', 0.95);
      world.heistFlares.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(p.x - f.x, p.y - f.y);
    if (dist <= f.radius) {
      f.chargeSec += dt;
      if (f.chargeSec >= 0.85) {
        f.state = 'claimed';
      }
    } else {
      f.chargeSec = Math.max(0, f.chargeSec - dt * 0.6);
    }
  }
}

/**
 * Updates Endgame Bounty Eye of the Storm shrinking/drifting calm pocket.
 * Deals rhythmic storm-wall tick damage if Barnaby flies outside the ring.
 */
export function updateStormEye(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  const eye = world.stormEye;
  if (!eye) return;
  if (!hasActiveBountyMutator(world, 'eye_of_storm')) {
    world.stormEye = null;
    return;
  }

  // Smoothly shrink down to minRadius and gently drift toward target
  eye.radius = Math.max(eye.minRadius, eye.radius - eye.shrinkRate * dt);
  const dx = eye.targetX - eye.x;
  const dy = eye.targetY - eye.y;
  const distToTarget = Math.hypot(dx, dy);
  if (distToTarget < 18) {
    eye.targetX = 320 + Math.random() * (WORLD_W - 640);
    eye.targetY = 200 + Math.random() * (WORLD_H - 360);
  } else {
    const step = Math.min(distToTarget, eye.driftSpeed * dt);
    eye.x += (dx / distToTarget) * step;
    eye.y += (dy / distToTarget) * step;
  }

  const p = world.player;
  const playerDist = Math.hypot(p.x - eye.x, p.y - eye.y);
  if (playerDist > eye.radius + 6) {
    eye.tickAccum += dt;
    if (eye.tickAccum >= 0.65) {
      eye.tickAccum = 0;
      if (p.invulnTimer <= 0) {
        damagePlayer(eye.damage, eye.accuracy, false, false, 'bounty.eye_of_storm');
        spawnFloatingText(world, p.x, p.y - 24, 'STORM WALL!', '#38BDF8', 0.92);
      }
    }
  } else {
    eye.tickAccum = Math.max(0, eye.tickAccum - dt * 0.8);
  }
}

/**
 * Updates Grand Sovereign Bullion's Gilded Vault Lockboxes.
 * Clamps shut across a rectangular safe-door footprint and vents slow diagonal bullion bars.
 */
export function updateVaultLockboxes(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.vaultLockboxes.length === 0) return;
  const p = world.player;

  for (let i = world.vaultLockboxes.length - 1; i >= 0; i -= 1) {
    const lb = world.vaultLockboxes[i];
    const ownerAlive = world.enemies.some((e) => e.id === lb.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.vaultLockboxes.splice(i, 1);
      continue;
    }

    lb.age += dt;
    if (lb.age < lb.duration) continue;

    // Vault doors slam shut!
    soundEngine.playGiantCannonBoom();
    world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
    const blastRadius = Math.hypot(lb.halfW, lb.halfH);
    spawnBlastRing(world, lb.x, lb.y, blastRadius, '#FBBF24', false);
    spawnExplosionParticles(world, lb.x, lb.y, '#FDE047', 16);

    const dx = Math.abs(p.x - lb.x);
    const dy = Math.abs(p.y - lb.y);
    const hitX = lb.halfW + PLAYER_HITBOX_RADIUS;
    const hitY = lb.halfH + PLAYER_HITBOX_RADIUS;
    if (dx <= hitX && dy <= hitY) {
      if (p.invulnTimer <= 0) {
        damagePlayer(lb.damage, lb.accuracy, true, true, 'boss_vault_king.lockbox');
      }
    } else if (dx <= hitX + PLAYER_SKIM_MARGIN && dy <= hitY + PLAYER_SKIM_MARGIN) {
      p.skimFlutterTimer = Math.max(p.skimFlutterTimer, 0.2);
      p.skimFlutterSide = p.x >= lb.x ? -1 : 1;
    }

    // Vent diagonal brass bullion bolts (leaving cardinal escape lanes clean)
    const ventCount = lb.ventBoltCount ?? 4;
    if (ventCount > 0 && world.activeEnemyBulletCount < ENEMY_BULLET_CAP - 10) {
      const ventDmg = lb.ventBoltDamage ?? Math.max(1, lb.damage * 0.5);
      const ventSpeed = lb.ventBoltSpeed ?? 182;
      for (let k = 0; k < ventCount; k += 1) {
        const angle = Math.PI * 0.25 + (k / ventCount) * Math.PI * 2;
        spawnEnemyBullet(
          world,
          lb.x + Math.cos(angle) * 26,
          lb.y + Math.sin(angle) * 18,
          angle,
          ventSpeed,
          ENEMY_BULLET_RADII.bullion_bar,
          'bullion_bar',
          { damage: ventDmg, accuracy: lb.accuracy, isHeavy: false, isBoss: true },
          4.2,
          undefined,
          undefined,
          false,
          lb.ownerKind ?? 'boss_vault_king'
        );
      }
    }

    world.vaultLockboxes.splice(i, 1);
  }
}



