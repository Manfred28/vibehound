/**
 * Rare guns that live on: Cryo-Spire, The Big One (`big_mine`) and Queen Wasp (`queen_wasp`).
 *
 * - One of each is out at a time. Firing again feeds it `damage * shots * power`.
 * - Feeds within 0.12 s are added up. They ignore volley falloff, because they are one hit by then.
 * - Each strikes through a bullet that is not in the pool (`hitter`), so crit, elements, armor shred and
 *   links work as they do for every other blast.
 * - Tail Gun and Wing Guns never feed. Double-Stamped feeds twice.
 * - They never remove or redirect enemy bullets (ORD-R2).
 */

import {
  WORLD_H,
  WORLD_W,
  findAutoAimTarget,
  findNearestEnemy,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  type EnemyUnit,
  type EngineWorldState,
  type PlayerBullet,
} from '../engineState';
import type { SpriteAtlas } from '../sprites';
import { createDefaultPlayerBullet } from '../world/playerBulletDefaults';
import { blastEnemies, type Blast } from './blastHit';
import { isInsideArena } from '../engine/spawnDirector';
import { fireExpireTriggers, triggerBulletOnKill } from './bulletTriggers';
import type { ResolvedCast } from './castTypes';
import { writeCastToHitter } from './emitBullets';
import { isLivingGun } from './gunFit';

export const LIVING_FEED_BATCH_SEC = 0.12;
const SPIRE_RADIUS = 115;
const SPIRE_MAX_GROWTH = 0.8;
/** The spire holds its size this long after a feed, so one steady gun can grow it. */
const SPIRE_DRAIN_DELAY_SEC = 1;
/** With enemies in the sky but none in its field for this long, it refreezes on one of them. */
export const SPIRE_IDLE_SEC = 1.5;
/** How far from the plane a gun plants. */
const PLANT_MIN_PX = 115;
const PLANT_MAX_PX = 380;
const SPIRE_PLANT_MAX_PX = 560;
const MINE_PLANT_MAX_PX = 540;
const MINE_RADIUS = 130;
const MINE_MAX_RADIUS = 240;
const MINE_MAX_FEEDS = 12;
const MINE_TRIP_RADIUS = 84;
const MINE_ARM_SEC = 0.35;
const MINE_GLIDE_SPEED = 340;
const MINE_DRIFT_BASE_SPEED = 155;
/** Share of an enemy's own radius that counts toward being inside a blast, as for the common blasts. */
const BLAST_REACH = 0.45;

function getMineTripRadius(mine: LivingBigMine): number {
  return Math.max(MINE_TRIP_RADIUS, Math.round(mine.radius * 0.56));
}

function findNearestInArenaEnemy(world: EngineWorldState, x: number, y: number): EnemyUnit | null {
  let best: EnemyUnit | null = null;
  let bestD2 = Infinity;
  for (const e of world.enemies) {
    if (e.hp <= 0 || !isInsideArena(world, e.x, e.y, 0)) continue;
    const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = e;
    }
  }
  return best;
}

interface LivingGun {
  x: number;
  y: number;
  /** Carries the last cast's crit, elements and links. Never in the bullet pool. */
  hitter: PlayerBullet;
  pendingDamage: number;
  batchTimer: number;
}

export interface LivingCryoSpire extends LivingGun {
  baseRadius: number;
  /** 0 to 0.8. */
  radiusBonus: number;
  unfedSec: number;
  /** Seconds since an enemy was last in its field. Stands still while the sky is empty. */
  idleSec: number;
  buffedBulletSerials: Set<number>;
}

export interface LivingBigMine extends LivingGun {
  /** 130 to 240. */
  radius: number;
  baseDamage: number;
  storedDamage: number;
  feedCount: number;
  ageSec: number;
  unfedSec: number;
  /** Counts down once a cat trips the mine. */
  armTimer: number;
  armed: boolean;
  /** Smooth relocation destination so aiming elsewhere glides the mine instead of teleporting. */
  targetX: number;
  targetY: number;
  /** 0..1 brief brass swell pulse on plant/feed. */
  feedFlash: number;
  absorbedBulletSerials: Set<number>;
}

export interface LivingQueenWasp extends LivingGun {
  angle: number;
  baseDamage: number;
  stingTimer: number;
  drones: number;
  maxDrones: number;
  sinceKillSec: number;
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

/** On the target: where the plane aims, or where the shot landed that set off a linked cast. */
function getPlantPoint(world: EngineWorldState, cast: ResolvedCast): { x: number; y: number } {
  const { node, originX, originY, baseAngle, ignoreEnemyId } = cast;
  let dist = 0;
  if (node.depth === 0) {
    const { aimTargetX, aimTargetY } = world.player;
    const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
    const target =
      aimTargetX > 0 || aimTargetY > 0 ? { x: aimTargetX, y: aimTargetY } : near;
    dist = target ? Math.hypot(target.x - originX, target.y - originY) : 245;
    const maxDist =
      node.archetypeId === 'cryo_spire'
        ? SPIRE_PLANT_MAX_PX
        : node.archetypeId === 'big_mine'
          ? MINE_PLANT_MAX_PX
          : PLANT_MAX_PX;
    dist = Math.max(PLANT_MIN_PX, Math.min(maxDist, dist));
  }
  return {
    x: Math.max(48, Math.min(WORLD_W - 48, originX + Math.cos(baseAngle) * dist)),
    y: Math.max(48, Math.min(WORLD_H - 48, originY + Math.sin(baseAngle) * dist)),
  };
}

function feed(gun: LivingGun, damage: number): void {
  gun.pendingDamage += damage;
  if (gun.batchTimer <= 0) gun.batchTimer = LIVING_FEED_BATCH_SEC;
}

/** Hands the cast of a rare gun over to `world.livingWeapons`. Returns false for every other gun. */
export function feedLivingWeapon(world: EngineWorldState, cast: ResolvedCast): boolean {
  const { node, baseAngle, requested, conditionalDmgMult, feedsLivingGuns } = cast;
  if (!isLivingGun(node.archetypeId)) return false;
  if (!feedsLivingGuns) return true;

  const guns = world.livingWeapons;
  const damage = Math.max(1, node.damage * requested * conditionalDmgMult);
  const at = getPlantPoint(world, cast);
  const plant = (): LivingGun => ({
    x: at.x,
    y: at.y,
    hitter: createDefaultPlayerBullet(),
    pendingDamage: damage,
    batchTimer: 0,
  });

  let gun: LivingGun;
  if (node.archetypeId === 'cryo_spire') {
    let spire = guns.cryoSpire;
    if (!spire) {
      spire = guns.cryoSpire = {
        ...plant(),
        baseRadius: SPIRE_RADIUS,
        radiusBonus: 0,
        unfedSec: 0,
        idleSec: 0,
        buffedBulletSerials: new Set(),
      };
      spawnBlastRing(world, at.x, at.y, SPIRE_RADIUS, '#38BDF8', true);
    } else {
      const reach = spire.baseRadius * (1 + spire.radiusBonus) * 1.5;
      if (node.depth === 0 && Math.hypot(at.x - spire.x, at.y - spire.y) > reach) {
        moveSpire(world, spire, at);
      }
      spire.radiusBonus = Math.min(SPIRE_MAX_GROWTH, spire.radiusBonus + 0.06);
      spire.unfedSec = 0;
      feed(spire, damage);
    }
    gun = spire;
  } else if (node.archetypeId === 'big_mine') {
    let mine = guns.bigMine;
    if (!mine) {
      mine = guns.bigMine = {
        ...plant(),
        pendingDamage: 0,
        radius: MINE_RADIUS,
        baseDamage: damage,
        storedDamage: damage,
        feedCount: 1,
        ageSec: 0,
        unfedSec: 0,
        armTimer: 0,
        armed: false,
        targetX: at.x,
        targetY: at.y,
        feedFlash: 1,
        absorbedBulletSerials: new Set(),
      };
      spawnBlastRing(world, at.x, at.y, 64, '#F59E0B', true);
    } else {
      mine.unfedSec = 0;
      mine.feedFlash = 1;
      const tripRadius = getMineTripRadius(mine);
      // Only hold position if a cat is already inside the trip radius (about to arm it anyway).
      if (
        !mine.armed &&
        node.depth === 0 &&
        Math.hypot(at.x - mine.x, at.y - mine.y) > Math.max(76, mine.radius * 0.45)
      ) {
        const { x: mx, y: my } = mine;
        const enemyTrippingMine = world.enemies.some(
          (e) =>
            e.hp > 0 &&
            (e.x - mx) ** 2 + (e.y - my) ** 2 <= (tripRadius + e.radius * BLAST_REACH) ** 2
        );
        if (!enemyTrippingMine) {
          mine.targetX = at.x;
          mine.targetY = at.y;
        }
      }
      if (mine.feedCount < MINE_MAX_FEEDS) {
        mine.feedCount += 1;
        mine.radius = Math.min(MINE_MAX_RADIUS, mine.radius + 8);
        feed(mine, damage);
      } else if (!mine.armed) {
        // At full charge, feeding again pops the mine immediately if any enemy is inside its blast ring.
        const { x: mx, y: my, radius: mr } = mine;
        const enemyInBlast = world.enemies.some(
          (e) =>
            e.hp > 0 &&
            (e.x - mx) ** 2 + (e.y - my) ** 2 <= (mr + e.radius * BLAST_REACH) ** 2
        );
        if (enemyInBlast) {
          mine.armed = true;
          mine.armTimer = MINE_ARM_SEC;
        }
      }
    }
    gun = mine;
  } else {
    let queen = guns.queenWasp;
    const baseDamage = node.damage * conditionalDmgMult;
    if (!queen) {
      queen = guns.queenWasp = {
        ...plant(),
        x: cast.originX,
        y: cast.originY,
        angle: baseAngle,
        baseDamage,
        stingTimer: 0.6,
        drones: 0,
        maxDrones: 0,
        sinceKillSec: 0,
      };
    } else {
      queen.baseDamage = Math.max(queen.baseDamage, baseDamage);
      feed(queen, damage);
    }
    queen.maxDrones = node.upgraded ? 8 : 6;
    gun = queen;
  }

  writeCastToHitter(world, gun.hitter, cast);
  gun.hitter.sourceArchetype = node.archetypeId;
  gun.hitter.rootShotId = 0;
  return true;
}

/** One strike of a rare gun, with everything its last cast carried. */
function strike(
  world: EngineWorldState,
  gun: LivingGun,
  blast: Pick<Blast, 'radius' | 'damage' | 'trippedBy' | 'firesLinks'>,
  onEnemyDeath: (e: EnemyUnit) => void,
  onKill?: () => void
): void {
  const { hitter } = gun;
  hitter.x = gun.x;
  hitter.y = gun.y;
  hitter.onKillProcs = 0;
  const alreadyDead = new Set<number>();
  blastEnemies(world, hitter, {
    x: gun.x,
    y: gun.y,
    reach: blast.radius > 0 ? BLAST_REACH : 0,
    directHitEnemyId: -1,
    ...blast,
    damage: Math.max(1, Math.round(blast.damage)),
    // One feed is many shots. Burns grow with the hit that starts them, so they start from one shot.
    igniteSeedDamage: hitter.baseDamage,
    corrosiveSeedDamage: hitter.baseDamage,
    onEnemyDeath: (victim) => {
      if (!alreadyDead.has(victim.id)) {
        alreadyDead.add(victim.id);
        onKill?.();
        triggerBulletOnKill(world, hitter, victim, onEnemyDeath);
      }
      onEnemyDeath(victim);
    },
  });
}

/** Whether feeds are waiting and their 0.12 s are over. */
function isBatchDue(gun: LivingGun, dt: number): boolean {
  if (gun.pendingDamage <= 0) return false;
  gun.batchTimer -= dt;
  return gun.batchTimer <= 0;
}

export function updateLivingWeapons(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void = () => {}
): void {
  updateSpire(world, dt, onEnemyDeath);
  updateBigMine(world, dt, onEnemyDeath);
  updateQueen(world, dt, onEnemyDeath);
}

/** Shatters the spire where it stands and refreezes it at `to`. */
function moveSpire(world: EngineWorldState, spire: LivingCryoSpire, to: { x: number; y: number }): void {
  spawnExplosionParticles(world, spire.x, spire.y, '#A5F3FC', 10);
  const ab = world.arenaBounds;
  spire.x = Math.max(ab.minX + 48, Math.min(ab.maxX - 48, to.x));
  spire.y = Math.max(ab.minY + 48, Math.min(ab.maxY - 48, to.y));
  spire.idleSec = 0;
  spawnBlastRing(world, spire.x, spire.y, spire.baseRadius * (1 + spire.radiusBonus), '#38BDF8', true);
}

/** A spire nobody is near does nothing, wherever a linked shot happened to plant it. */
function followEnemies(world: EngineWorldState, spire: LivingCryoSpire, radius: number, dt: number): void {
  const { x, y } = world.player;
  const target = findAutoAimTarget(world, x, y);
  // Cats still on their way in are not worth a move.
  if (!target || !isInsideArena(world, target.x, target.y, 0)) return;
  const isInField = (e: EnemyUnit) =>
    e.hp > 0 && Math.hypot(e.x - spire.x, e.y - spire.y) <= radius + e.radius * BLAST_REACH;
  if (world.enemies.some(isInField)) {
    spire.idleSec = 0;
    return;
  }
  spire.idleSec += dt;
  if (spire.idleSec >= SPIRE_IDLE_SEC) moveSpire(world, spire, target);
}

function updateSpire(world: EngineWorldState, dt: number, onEnemyDeath: (e: EnemyUnit) => void): void {
  const spire = world.livingWeapons.cryoSpire;
  if (!spire) return;
  spire.unfedSec += dt;
  if (spire.unfedSec > SPIRE_DRAIN_DELAY_SEC) {
    spire.radiusBonus = Math.max(0, spire.radiusBonus - 0.15 * dt);
  }
  const radius = spire.baseRadius * (1 + spire.radiusBonus);
  followEnemies(world, spire, radius, dt);

  // Your other shots gain a Chill and 30% damage on their way through, once each.
  for (const b of world.playerBullets) {
    if (!b.active || spire.buffedBulletSerials.has(b.serial)) continue;
    if ((b.x - spire.x) ** 2 + (b.y - spire.y) ** 2 > radius * radius) continue;
    spire.buffedBulletSerials.add(b.serial);
    b.damage *= 1.3;
    b.rimeStacksOnHit = Math.min(4, b.rimeStacksOnHit + 1);
  }

  if (isBatchDue(spire, dt)) {
    const damage = spire.pendingDamage;
    spire.pendingDamage = 0;
    strike(world, spire, { radius, damage, firesLinks: true }, onEnemyDeath);
    spawnBlastRing(world, spire.x, spire.y, radius, '#7DD3FC', true);
  }

  if (spire.unfedSec >= 4) {
    world.livingWeapons.cryoSpire = null;
    fireExpireTriggers(world, spire.hitter, spire.hitter.angle, -1, onEnemyDeath);
  }
}

function updateBigMine(world: EngineWorldState, dt: number, onEnemyDeath: (e: EnemyUnit) => void): void {
  const mine = world.livingWeapons.bigMine;
  if (!mine) return;
  mine.ageSec += dt;
  mine.unfedSec += dt;
  mine.feedFlash = Math.max(0, mine.feedFlash - dt * 4.5);

  const ab = world.arenaBounds;
  const clampX = (x: number) => Math.max(ab.minX + 36, Math.min(ab.maxX - 36, x));
  const clampY = (y: number) => Math.max(ab.minY + 36, Math.min(ab.maxY - 36, y));

  if (!mine.armed) {
    const dx = mine.targetX - mine.x;
    const dy = mine.targetY - mine.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      const step = Math.min(dist, MINE_GLIDE_SPEED * dt);
      mine.x = clampX(mine.x + (dx / dist) * step);
      mine.y = clampY(mine.y + (dy / dist) * step);
    } else {
      if (dist > 0.5) {
        mine.x = clampX(mine.targetX);
        mine.y = clampY(mine.targetY);
      }
      // Magnetic proximity drift: never sit stranded in empty air while enemies are in the arena.
      const quarry = findNearestInArenaEnemy(world, mine.x, mine.y);
      if (quarry) {
        const qx = quarry.x - mine.x;
        const qy = quarry.y - mine.y;
        const qDist = Math.hypot(qx, qy);
        if (qDist > 4) {
          const driftSpeed = MINE_DRIFT_BASE_SPEED + mine.feedCount * 5;
          const step = Math.min(qDist, driftSpeed * dt);
          mine.x = clampX(mine.x + (qx / qDist) * step);
          mine.y = clampY(mine.y + (qy / qDist) * step);
          mine.targetX = mine.x;
          mine.targetY = mine.y;
        }
      }
    }
  } else {
    // Gentle magnetic pull while arming so fast cats cannot effortlessly slip out of the blast.
    const quarry = findNearestInArenaEnemy(world, mine.x, mine.y);
    if (quarry) {
      const qx = quarry.x - mine.x;
      const qy = quarry.y - mine.y;
      const qDist = Math.hypot(qx, qy);
      if (qDist > 10 && qDist <= mine.radius + quarry.radius) {
        const step = Math.min(qDist - 10, 68 * dt);
        mine.x = clampX(mine.x + (qx / qDist) * step);
        mine.y = clampY(mine.y + (qy / qDist) * step);
        mine.targetX = mine.x;
        mine.targetY = mine.y;
      }
    }
  }

  if (isBatchDue(mine, dt)) {
    mine.storedDamage += mine.pendingDamage;
    mine.pendingDamage = 0;
    spawnBlastRing(world, mine.x, mine.y, 44, '#FBBF24', true);
  }
  // Grows by itself for 5 s, by 20% of a shot per second.
  if (mine.ageSec <= 5) mine.storedDamage += mine.baseDamage * 0.2 * dt;
  // Unfed for 3 s, it loses 8% a second of what is above the base.
  if (mine.unfedSec > 3 && mine.storedDamage > mine.baseDamage) {
    mine.storedDamage -= (mine.storedDamage - mine.baseDamage) * 0.08 * dt;
  }

  // Your other shots pass through and leave half their damage (catch radius scales slightly with size).
  const absorbR = 54 + mine.feedCount * 2;
  const absorbR2 = absorbR * absorbR;
  for (const b of world.playerBullets) {
    if (!b.active || mine.absorbedBulletSerials.has(b.serial)) continue;
    if ((b.x - mine.x) ** 2 + (b.y - mine.y) ** 2 > absorbR2) continue;
    mine.absorbedBulletSerials.add(b.serial);
    mine.storedDamage += b.damage * 0.5;
    mine.unfedSec = 0;
  }

  if (!mine.armed) {
    const tripRadius = getMineTripRadius(mine);
    const fullChargeBlastTrip = mine.feedCount >= MINE_MAX_FEEDS;
    const effectiveTrip = fullChargeBlastTrip ? mine.radius * 0.92 : tripRadius;
    mine.armed = world.enemies.some(
      (e) =>
        e.hp > 0 &&
        (e.x - mine.x) ** 2 + (e.y - mine.y) ** 2 <= (effectiveTrip + e.radius * BLAST_REACH) ** 2
    );
    mine.armTimer = MINE_ARM_SEC;
    return;
  }
  mine.armTimer -= dt;
  if (mine.armTimer > 0) return;

  // Gone before it strikes, so a link it sets off plants a new one.
  world.livingWeapons.bigMine = null;
  const damage = mine.storedDamage + mine.pendingDamage;
  strike(world, mine, { radius: mine.radius, damage, firesLinks: true }, onEnemyDeath);
  fireExpireTriggers(world, mine.hitter, mine.hitter.angle, -1, onEnemyDeath);
  spawnBlastRing(world, mine.x, mine.y, mine.radius, '#FB923C', true);
  spawnExplosionParticles(world, mine.x, mine.y, '#FDE047', 16);
  spawnFloatingText(world, mine.x, mine.y - 24, `BOOM ${Math.round(damage)}`, '#FDE047', 0.85);
}

function updateQueen(world: EngineWorldState, dt: number, onEnemyDeath: (e: EnemyUnit) => void): void {
  const queen = world.livingWeapons.queenWasp;
  if (!queen) return;
  queen.sinceKillSec += dt;
  if (queen.sinceKillSec >= 8 && queen.drones > 0) {
    queen.drones -= 1;
    queen.sinceKillSec = 0;
  }

  const prey = findNearestEnemy(world, queen.x, queen.y, -1);
  queen.stingTimer -= dt;
  const isDiveDue = isBatchDue(queen, dt);
  if (!prey) return;

  const dist = Math.hypot(prey.x - queen.x, prey.y - queen.y);
  queen.angle = Math.atan2(prey.y - queen.y, prey.x - queen.x);
  if (dist > 34) {
    const move = Math.min(dist - 24, 340 * dt);
    queen.x += Math.cos(queen.angle) * move;
    queen.y += Math.sin(queen.angle) * move;
  }

  const hit = (damage: number, firesLinks: boolean) =>
    strike(
      world,
      queen,
      { radius: 0, trippedBy: prey, damage: damage * (1 + queen.drones * 0.08), firesLinks },
      onEnemyDeath,
      () => {
        queen.drones = Math.min(queen.maxDrones, queen.drones + 1);
        queen.sinceKillSec = 0;
      }
    );

  if (queen.stingTimer <= 0) {
    queen.stingTimer = 0.6;
    hit(queen.baseDamage * 0.4, false);
  }
  if (isDiveDue && prey.hp > 0) {
    const damage = queen.pendingDamage;
    queen.pendingDamage = 0;
    queen.x = prey.x - Math.cos(queen.angle) * 20;
    queen.y = prey.y - Math.sin(queen.angle) * 20;
    hit(damage, true);
    spawnExplosionParticles(world, prey.x, prey.y, '#C084FC', 8);
  }
}

export function drawLivingWeapons(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas?: SpriteAtlas
): void {
  const lw = world.livingWeapons;
  const t = world.totalTime;

  if (lw.cryoSpire) {
    const s = lw.cryoSpire;
    // The field draws in just before the spire moves.
    const leaving = Math.max(0, Math.min(1, (s.idleSec - (SPIRE_IDLE_SEC - 0.35)) / 0.35));
    const r = s.baseRadius * (1 + s.radiusBonus) * (1 - 0.6 * leaving);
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
    const armProgress = m.armed ? Math.max(0, Math.min(1, 1 - m.armTimer / MINE_ARM_SEC)) : 0;
    const feedSwell = 1 + m.feedFlash * 0.12;
    const breathe = m.armed
      ? 1 + armProgress * 0.14 + Math.sin(t * 14) * 0.04
      : 1 + Math.sin(t * 3.2) * 0.025;
    const scale = feedSwell * breathe;
    const bodyDia = (46 + m.feedCount * 2.4) * scale;

    ctx.save();
    // Blast radius boundary & subtle amber/crimson fill when armed
    if (m.armed) {
      const zoneGrad = ctx.createRadialGradient(m.x, m.y, bodyDia * 0.25, m.x, m.y, m.radius);
      zoneGrad.addColorStop(0, `rgba(249, 115, 22, ${(0.12 + armProgress * 0.16).toFixed(3)})`);
      zoneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.03)');
      ctx.fillStyle = zoneGrad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = m.armed
      ? 'rgba(249, 115, 22, 0.82)'
      : m.feedCount >= MINE_MAX_FEEDS
        ? 'rgba(251, 191, 36, 0.62)'
        : 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = m.armed ? 2.2 : 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle directional magnetic pull indicator toward the nearest quarry while drifting
    if (!m.armed) {
      const quarry = findNearestInArenaEnemy(world, m.x, m.y);
      if (quarry) {
        const ang = Math.atan2(quarry.y - m.y, quarry.x - m.x);
        const arcR = bodyDia * 0.64;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(m.x, m.y, arcR, ang - 0.55, ang + 0.55);
        ctx.stroke();
      }
    }

    // Soft warm core aura beneath the mine chassis
    const auraR = bodyDia * 0.72;
    const aura = ctx.createRadialGradient(m.x, m.y, auraR * 0.15, m.x, m.y, auraR);
    aura.addColorStop(
      0,
      m.armed ? 'rgba(239, 68, 68, 0.45)' : `rgba(245, 158, 11, ${(0.22 + m.feedFlash * 0.22).toFixed(3)})`
    );
    aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(m.x, m.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Armed anticipation countdown ring around the chassis
    if (m.armed) {
      const ringR = bodyDia * 0.58;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(m.x, m.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * armProgress);
      ctx.stroke();
    }

    // Bespoke hand-painted riveted naval mine sprite (with iron/brass fallback while loading)
    const sprite = atlas?.units.ordnance_big_mine;
    ctx.translate(m.x, m.y);
    ctx.rotate(t * (m.armed ? 1.4 : 0.35));
    if (sprite?.ready) {
      ctx.drawImage(sprite.canvas, -bodyDia * 0.5, -bodyDia * 0.5, bodyDia, bodyDia);
    } else {
      const r = bodyDia * 0.42;
      ctx.fillStyle = '#3B3632';
      ctx.strokeStyle = '#C9963B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        ctx.fillStyle = '#B88735';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = m.armed ? '#EF4444' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (lw.queenWasp) {
    const q = lw.queenWasp;
    const wingBeat = Math.sin(t * 36);
    const wingSpread = 0.34 + Math.abs(wingBeat) * 0.24;

    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.angle);

    // Subtle royal-violet & gold flight aura
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    aura.addColorStop(0, 'rgba(232, 121, 249, 0.35)');
    aura.addColorStop(0.6, 'rgba(124, 58, 237, 0.14)');
    aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twin buzzing translucent gossamer wings (fore & hind pair)
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(-0.48 - wingSpread * 0.45);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.44)';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-1, -10.5, 4.6, 10.5, 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wing venation rib
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(-2.5, -17);
      ctx.stroke();
      ctx.restore();
    }

    // Rear serrated gilded stinger
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#1E1033';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-16.5, 0);
    ctx.lineTo(-10.5, -2.5);
    ctx.lineTo(-10.5, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Banded royal-violet & antique gold abdomen
    const abdGrad = ctx.createLinearGradient(-12, -5, 2, 5);
    abdGrad.addColorStop(0, '#3B0764');
    abdGrad.addColorStop(0.5, '#6D28D9');
    abdGrad.addColorStop(1, '#2E1065');
    ctx.fillStyle = abdGrad;
    ctx.strokeStyle = '#140826';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-5.5, 0, 7.2, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold wasp stripes across abdomen
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    for (const sx of [-8.8, -5.5, -2.4]) {
      const halfH = sx === -5.5 ? 4.0 : 3.0;
      ctx.beginPath();
      ctx.moveTo(sx, -halfH);
      ctx.lineTo(sx, halfH);
      ctx.stroke();
    }

    // Armored brass-crested thorax & head
    const thoraxGrad = ctx.createRadialGradient(4, -1.5, 1, 3.5, 0, 7);
    thoraxGrad.addColorStop(0, '#FDE047');
    thoraxGrad.addColorStop(0.55, '#B45309');
    thoraxGrad.addColorStop(1, '#4C1D95');
    ctx.fillStyle = thoraxGrad;
    ctx.strokeStyle = '#140826';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(4.2, 0, 5.8, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crowned head & glowing emerald-gold compound eyes
    ctx.fillStyle = '#581C87';
    ctx.strokeStyle = '#140826';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(10.5, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(11.6, -1.8, 1.25, 0, Math.PI * 2);
    ctx.arc(11.6, 1.8, 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Swept brass antennae
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(13, -1.5);
    ctx.quadraticCurveTo(16.5, -4.5, 17.5, -6.5);
    ctx.moveTo(13, 1.5);
    ctx.quadraticCurveTo(16.5, 4.5, 17.5, 6.5);
    ctx.stroke();

    ctx.restore();

    // Orbiting winged mini-wasp drones
    for (let d = 0; d < q.drones; d += 1) {
      const a = t * 3.2 + (d * Math.PI * 2) / Math.max(1, q.drones);
      const dx = q.x + Math.cos(a) * 23;
      const dy = q.y + Math.sin(a) * 23;
      const heading = a + Math.PI * 0.5;
      const flap = Math.sin(t * 44 + d * 2.1) * 0.35;

      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(heading);

      // Tiny buzzing wings
      ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-0.5, -4.5 + flap, 2.0, 4.2, 0.25, 0, Math.PI * 2);
      ctx.ellipse(-0.5, 4.5 - flap, 2.0, 4.2, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Banded drone body
      ctx.fillStyle = '#A855F7';
      ctx.strokeStyle = '#1E1033';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-1.4, -2.0, 1.8, 4.0);
      ctx.beginPath();
      ctx.arc(3.6, 0, 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}
