import { soundEngine } from '../audio';
import {
  ENEMY_BULLET_RADII,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnParticle,
  type EnemyUnit,
  type EngineWorldState,
  type MoonEclipseHazard,
} from '../engineState';
import { hasActiveCardTableAttack } from '../engine/hazardsSystem';
import { getEclipseMaxTurn } from '../engine/nyxHazards';
import { clampArenaX, clampArenaY, isInsideArena } from '../engine/spawnDirector';
import {
  computeHitJolt,
  computePreFireCharge,
  computeRecoilKinematics,
  computeSpawnScale,
  drawMuzzleFlash,
  drawPreFireGlint,
} from '../unitAnimations';
import { ENEMY_DROP_RATES, getScaledEnemyAttack } from './scaling';
import {
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
  steerOrbitBand,
  tryClaimMobTelegraphWindow,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== NYX'S PACK (THE ENDLESS DARK) ====================
// Her light cat, the Void-Walker Sphynx, lives in `endlessDarkVoid.ts`.

const ECLIPSE_HALF_WIDTH = 85;
const ECLIPSE_RISE_SEC = 1.2;
const ECLIPSE_FLARES = 3;
const ECLIPSE_ELITE_FLARES = 4;
/** Contessa Corona, phase 2: the wait before the flare that burns the shade instead. */
const ECLIPSE_TOTALITY_SEC = 0.9;
const ECLIPSE_FLARE_GAP_SEC = 0.6;
const ECLIPSE_BURN_SEC = 0.15;
const ECLIPSE_REST_SEC = 6;
/** How far to the side of the player the middle of the band starts. */
const ECLIPSE_MAX_SIDE = 220;
const ECLIPSE_MIN_SIDE = 150;
/** Farthest the player ever has to fly to be well inside the shade. */
const ECLIPSE_REACH = 160;
const ECLIPSE_MIN_RANGE = 200;
const ECLIPSE_SHOTS = 3;
const ECLIPSE_SHOT_GAP_SEC = 1.6;
/** The ace fires threes, faster. */
const ECLIPSE_ACE_SHOTS = 4;
const ECLIPSE_ACE_SHOT_GAP_SEC = 1.1;

const TUXEDO_EN_GARDE_SEC = 0.55;
/** The dash line follows the player until this much of the stance is left. */
const TUXEDO_LOCK_SEC = 0.25;
const TUXEDO_DASH_SEC = 0.75;
const TUXEDO_DASH_LEN = 460;
const TUXEDO_PASS_DIST = 90;
/** Later cuts of an ace's set each open this much after the one before. */
const TUXEDO_ACE_STAGGER_SEC = 0.35;
const TUXEDO_ACE_EN_GARDE_SEC = 0.9;
/** Distance from the middle of the triangle to its sides. */
const TUXEDO_TRIANGLE_INNER = 110;
const TUXEDO_CUT_HOLD_SEC = 0.6;
const TUXEDO_CUT_BURST_SEC = 0.15;
const TUXEDO_CUT_HALF_WIDTH = 26;
/** Wind-up of the closing lance. The drawn aim follows the player until `LOCK` is left. */
const TUXEDO_LANCE_SEC = 0.4;
const TUXEDO_LANCE_LOCK_SEC = 0.25;
const TUXEDO_LANCE_SPEED = 320;

/** True if, at the player's distance along the band, some part of the shade is well inside the sky. */
function hasShelter(world: EngineWorldState, e: EnemyUnit, angle: number, reach: number): boolean {
  const p = world.player;
  const ab = world.arenaBounds;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const along = (p.x - e.x) * ux + (p.y - e.y) * uy;
  if (along < 80) return false;
  const across = (p.y - e.y) * ux - (p.x - e.x) * uy;
  const inner = ECLIPSE_HALF_WIDTH - 20;
  const side = Math.max(-inner, Math.min(inner, across));
  const x = e.x + ux * along - uy * side;
  const y = e.y + uy * along + ux * side;
  return (
    Math.abs(across - side) <= reach &&
    x >= ab.minX + 40 &&
    x <= ab.maxX - 40 &&
    y >= ab.minY + 40 &&
    y <= ab.maxY - 40
  );
}

/** The place an event asks the player to stay in, if any. */
function getHeldArea(world: EngineWorldState): { x: number; y: number } | null {
  if (world.holdZone && !world.holdZone.completed) return world.holdZone;
  const ship = world.airshipEscort;
  return ship && !ship.destroyed && !ship.delivered ? ship : null;
}

/** One moon at a time, and never together with another rule-changing attack. */
function canRaiseMoon(world: EngineWorldState): boolean {
  return (
    world.moonEclipses.length === 0 &&
    world.eclipseCooldown <= 0 &&
    world.processions.length === 0 &&
    !world.trick &&
    !hasActiveCardTableAttack(world)
  );
}

function raiseMoon(world: EngineWorldState, e: EnemyUnit): void {
  const p = world.player;
  const dist = Math.hypot(p.x - e.x, p.y - e.y);
  const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
  const atk = getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss));
  const h: MoonEclipseHazard = {
    ownerEnemyId: e.id,
    ownerKind: 'void_eclipse',
    x: e.x,
    y: e.y,
    angle: toPlayer,
    turnDir: Math.random() < 0.5 ? 1 : -1,
    halfWidth: ECLIPSE_HALF_WIDTH,
    age: 0,
    riseSec: ECLIPSE_RISE_SEC,
    flares: Array.from({ length: e.isElite && !e.isMiniboss ? ECLIPSE_ELITE_FLARES : ECLIPSE_FLARES }, (_, i) => ({
      at: i * ECLIPSE_FLARE_GAP_SEC,
      inverted: false,
    })),
    burnSec: ECLIPSE_BURN_SEC,
    // An elite's band turns back after its second flare.
    turnBackAt: e.isElite && !e.isMiniboss ? ECLIPSE_FLARE_GAP_SEC + ECLIPSE_BURN_SEC : undefined,
    twoSided: Boolean(e.isMiniboss),
    damage: atk.damage,
    accuracy: atk.accuracy,
    hasHitPlayer: false,
    flaresHeard: 0,
    sourceLabel: 'void_eclipse.flare',
  };
  const turnSec = h.turnBackAt ?? h.flares.at(-1)!.at + h.burnSec;
  if (e.isMiniboss && e.phase >= 2) h.flares.push({ at: h.flares.at(-1)!.at + ECLIPSE_TOTALITY_SEC, inverted: true });

  // An event's area gets the shade, as long as the player is near enough to reach it.
  const held = getHeldArea(world);
  const toHeld = held && Math.hypot(held.x - e.x, held.y - e.y) > 120 ? Math.atan2(held.y - e.y, held.x - e.x) : null;
  if (toHeld !== null && hasShelter(world, e, toHeld, ECLIPSE_REACH)) {
    h.angle = toHeld;
  } else {
    const side = Math.min(ECLIPSE_MIN_SIDE + Math.random() * (ECLIPSE_MAX_SIDE - ECLIPSE_MIN_SIDE), dist * 0.75);
    const swing = Math.asin(side / dist);
    const first = Math.random() < 0.5 ? 1 : -1;
    // Any side and turn whose shade stays inside the sky will do; failing that, it falls on the player.
    const options = ([first, -first] as const).flatMap((s) =>
      ([h.turnDir, -h.turnDir] as (1 | -1)[]).map((turnDir) => ({ angle: toPlayer + s * swing, turnDir }))
    );
    const fair = options.find(({ angle, turnDir }) => {
      const turned = angle + turnDir * getEclipseMaxTurn(dist) * turnSec;
      return hasShelter(world, e, angle, ECLIPSE_REACH) && hasShelter(world, e, turned, Infinity);
    });
    if (fair) Object.assign(h, fair);
  }
  world.moonEclipses.push(h);
  e.recoilTimer = 0.2;
  soundEngine.playThermalCharge();
}

/**
 * Eclipse Chartreux (`void_eclipse`): heavy and armoured. Raises a black moon that throws a band of
 * shadow across the sky, then burns everything outside it three times while the band slowly turns.
 * Elite: a fourth flare, and the band turns back after the second.
 * Ace (Contessa Corona): the band runs both ways. In phase 2 one last flare burns the band instead.
 */
export const voidEclipseHandler: EnemyArchetypeHandler = {
  kind: 'void_eclipse',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 42 : isElite ? 32 : 26),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 2300 : isElite ? 620 : 300),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.void_eclipse,
  getInitialFireCooldown: () => 1.2,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => ({
    ...initStandardEdgeSpawn(world, edge, forcedPos, 240 + Math.random() * 80, anchorBearing),
    extra: { dashTimer: 1.4 + Math.random() * 0.8, burstShotsLeft: 1 },
  }),

  update(e, { world }, dt, angleToPlayer, canFire) {
    e.angle = angleToPlayer;
    if (world.moonEclipses.some((h) => h.ownerEnemyId === e.id)) {
      // He stands still, so the shade only moves as it is drawn.
      e.vx = 0;
      e.vy = 0;
      e.dashTimer = ECLIPSE_REST_SEC;
      e.burstShotsLeft = e.isMiniboss ? ECLIPSE_ACE_SHOTS : ECLIPSE_SHOTS;
      e.fireCooldown = 1;
      // Her signature waits for the moon to set.
      e.aceSpecialCooldown = Math.max(e.aceSpecialCooldown ?? 0, 1.5);
      return 'keep';
    }

    steerOrbitBand(e, world, dt, 280, 420, 74);
    if (!canFire || !isInsideArena(world, e.x, e.y, 30)) return 'keep';

    e.dashTimer = Math.max(0, (e.dashTimer ?? ECLIPSE_REST_SEC) - dt);
    const p = world.player;
    if (
      e.dashTimer <= 0 &&
      (e.aceSpecialTelegraph ?? 0) <= 0 &&
      canRaiseMoon(world) &&
      Math.hypot(p.x - e.x, p.y - e.y) >= ECLIPSE_MIN_RANGE
    ) {
      raiseMoon(world, e);
      return 'keep';
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0 && (e.burstShotsLeft ?? 0) > 0) {
      e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
      // Parked once he is done: a spent cat must not hold one of the squad's turns to shoot.
      e.fireCooldown = e.burstShotsLeft > 0 ? (e.isMiniboss ? ECLIPSE_ACE_SHOT_GAP_SEC : ECLIPSE_SHOT_GAP_SEC) : 99;
      e.recoilTimer = 0.16;
      for (const off of e.isMiniboss ? [-0.28, 0, 0.28] : [0]) {
        const aim = angleToPlayer + off;
        spawnEnemyBullet(
          world,
          e.x + Math.cos(aim) * 24,
          e.y + Math.sin(aim) * 24,
          aim,
          e.isMiniboss ? 185 : 150,
          ENEMY_BULLET_RADII.void_orb,
          'void_orb',
          getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss)),
          7,
          undefined,
          undefined,
          false,
          'void_eclipse'
        );
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const drawW = e.isMiniboss ? 156 : e.isElite ? 120 : 102;
    const drawH = drawW * (sprite.height / sprite.width);
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const windUp = (e.dashTimer ?? 9) < 0.45 ? 1 - (e.dashTimer ?? 0) / 0.45 : 0;
    const charge = Math.max(computePreFireCharge(e, 0.38), windUp);
    const breathe = Math.sin(totalTime * 4 + e.id) * 0.025 + charge * 0.05;

    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + breathe),
      spawnS * rec.scaleY * hit.scaleY * (1 + breathe)
    );
    const oy = -drawH * sprite.pivotY;
    const frame = (e.recoilTimer ?? 0) > 0 ? 2 : charge > 0.12 ? 1 : 0;
    drawUnitSpriteWithFlash(ctx, sprite, -drawW * sprite.pivotX, oy, drawW, drawH, e.hitFlash, false, frame);
    if (charge > 0.08) drawPreFireGlint(ctx, 0, oy + drawH * 0.86, charge, '#FDE68A', 8);
    if (rec.flashFrac > 0.15) drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#A78BFA', 11);
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

type CutLeg = NonNullable<EnemyUnit['cutLegs']>[number];

/** How far a line from (x, y) can run before it comes within 60px of a wall. */
function roomAlong(world: EngineWorldState, x: number, y: number, angle: number): number {
  const ab = world.arenaBounds;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const roomX = ux > 0 ? (ab.maxX - 60 - x) / ux : ux < 0 ? (ab.minX + 60 - x) / ux : Infinity;
  const roomY = uy > 0 ? (ab.maxY - 60 - y) / uy : uy < 0 ? (ab.minY + 60 - y) / uy : Infinity;
  return Math.max(0, Math.min(roomX, roomY));
}

/**
 * A dash along a line that passes 90px from the player, on the side they are flying to.
 * Tries the other side when the walls leave too little room.
 */
function aimDash(e: EnemyUnit, world: EngineWorldState): CutLeg {
  const p = world.player;
  const dist = Math.hypot(p.x - e.x, p.y - e.y);
  const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
  const swing = Math.asin(Math.min(0.95, TUXEDO_PASS_DIST / Math.max(1, dist)));
  const drift = p.vy * Math.cos(toPlayer) - p.vx * Math.sin(toPlayer);
  const side = Math.abs(drift) > 30 ? Math.sign(drift) : (e.burstDir ?? e.orbitDir);

  let best = { len: -1, angle: toPlayer, side };
  for (const s of [side, -side]) {
    const angle = toPlayer + s * swing;
    const len = Math.min(TUXEDO_DASH_LEN, roomAlong(world, e.x, e.y, angle));
    if (len > best.len) best = { len, angle, side: s };
    if (len >= dist) break;
  }
  e.burstDir = best.side;
  return { x1: e.x, y1: e.y, x2: e.x + Math.cos(best.angle) * best.len, y2: e.y + Math.sin(best.angle) * best.len };
}

/** An elite's second dash: square across the first, 90px from the player, from the end nearer to him. */
function crossDash(e: EnemyUnit, world: EngineWorldState, first: CutLeg): CutLeg {
  const p = world.player;
  const ab = world.arenaBounds;
  const along = Math.atan2(first.y2 - first.y1, first.x2 - first.x1);
  const drift = p.vx * Math.cos(along) + p.vy * Math.sin(along);
  const side = Math.abs(drift) > 30 ? Math.sign(drift) : 1;
  const mx = clampTo(p.x + Math.cos(along) * TUXEDO_PASS_DIST * side, ab.minX + 60, ab.maxX - 60);
  const my = clampTo(p.y + Math.sin(along) * TUXEDO_PASS_DIST * side, ab.minY + 60, ab.maxY - 60);
  const [a, b] = [along + Math.PI / 2, along - Math.PI / 2].map((angle) => {
    const len = Math.min(TUXEDO_DASH_LEN / 2, roomAlong(world, mx, my, angle));
    return { x: mx + Math.cos(angle) * len, y: my + Math.sin(angle) * len };
  });
  const [from, to] = Math.hypot(a.x - e.x, a.y - e.y) <= Math.hypot(b.x - e.x, b.y - e.y) ? [a, b] : [b, a];
  return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
}

/** Count Midnight: a triangle around the player, and in phase 2 one more cut through its middle. */
function triangleDashes(e: EnemyUnit, world: EngineWorldState): CutLeg[] {
  const p = world.player;
  const ab = world.arenaBounds;
  const reach = TUXEDO_TRIANGLE_INNER * 2;
  const cx = clampTo(p.x, ab.minX + reach + 60, ab.maxX - reach - 60);
  const cy = clampTo(p.y, ab.minY + reach + 60, ab.maxY - reach - 60);
  const toCat = Math.atan2(e.y - cy, e.x - cx);
  const [a, b, c] = [0, 1, 2].map((k) => {
    const angle = toCat + (k * Math.PI * 2) / 3;
    return { x: cx + Math.cos(angle) * reach, y: cy + Math.sin(angle) * reach };
  });
  const leg = (from: { x: number; y: number }, to: { x: number; y: number }): CutLeg => ({ x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  const legs = [leg(a, b), leg(b, c), leg(c, a)];
  if (e.phase >= 2) legs.push(leg(a, { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }));
  return legs;
}

function clampTo(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function enGarde(e: EnemyUnit, sec: number): void {
  e.dashState = 'telegraph';
  e.fireCooldown = 99;
  e.dashTimer = sec;
  e.telegraphTimer = sec;
  e.vx = 0;
  e.vy = 0;
}

function startDash(e: EnemyUnit, world: EngineWorldState): void {
  const leg = e.cutLegs![e.cutLeg ?? 0];
  const len = Math.hypot(leg.x2 - leg.x1, leg.y2 - leg.y1);
  const dashSec = Math.max(0.2, (TUXEDO_DASH_SEC * len) / TUXEDO_DASH_LEN);
  const atk = getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss));
  e.x = leg.x1;
  e.y = leg.y1;
  e.telegraphTimer = 0;
  e.dashState = 'dash_slash';
  e.dashTimer = dashSec;
  e.dashVx = (leg.x2 - leg.x1) / dashSec;
  e.dashVy = (leg.y2 - leg.y1) / dashSec;
  world.fencingCuts.push({
    ownerEnemyId: e.id,
    ownerKind: 'void_tuxedo',
    x1: leg.x1,
    y1: leg.y1,
    x2: leg.x1,
    y2: leg.y1,
    dashLeft: dashSec,
    endX: leg.x2,
    endY: leg.y2,
    held: Boolean(e.isElite || e.isMiniboss),
    age: 0,
    holdSec: TUXEDO_CUT_HOLD_SEC,
    burstSec: TUXEDO_CUT_BURST_SEC,
    halfWidth: TUXEDO_CUT_HALF_WIDTH,
    damage: atk.damage,
    accuracy: atk.accuracy,
    hasHitPlayer: false,
    burstSoundPlayed: false,
    sourceLabel: 'void_tuxedo.cut',
  });
  soundEngine.playCleaverSlash();
  spawnExplosionParticles(world, e.x, e.y, '#FDE68A', 7);
}

/**
 * Eclipse Tuxedo (`void_tuxedo`): a duelist with a monocle. Salutes, dashes past the player and
 * leaves a hair-thin cut in the sky, which opens wide a moment later. Meanwhile he aims one lance.
 * Elite: a second dash across the first; both cuts open together.
 * Ace (Count Midnight): three cuts around the player that open in the order he drew them, so the
 * middle is safe. In phase 2 a fourth splits the middle and opens last.
 * His sprite stands upright facing the viewer, so it is never turned toward the player.
 */
export const voidTuxedoHandler: EnemyArchetypeHandler = {
  kind: 'void_tuxedo',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 2200 : isElite ? 580 : 275),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.void_tuxedo,
  getInitialFireCooldown: () => 0.95 + Math.random() * 0.55,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 118 + Math.random() * 96, anchorBearing),

  update(e, { world }, dt, angleToPlayer, canFire) {
    e.dashState ??= 'approach';
    e.angle = angleToPlayer;
    // His signature volley belongs between two sets.
    if (e.dashState !== 'approach') e.aceSpecialCooldown = Math.max(e.aceSpecialCooldown ?? 0, 0.6);

    if (e.dashState === 'approach') {
      steerOrbitBand(e, world, dt, 200, 310, 150);
      const p = world.player;
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      // A cut opening among the flares would be one rule too many, so he waits for the moon to set.
      if (!canFire || world.moonEclipses.length > 0 || !isInsideArena(world, e.x, e.y, 42)) return 'keep';
      e.fireCooldown -= dt;
      if (e.fireCooldown > 0) return 'keep';
      if (dist < 130 || dist > 430 || !tryClaimMobTelegraphWindow(world, e, 0.3)) {
        e.fireCooldown = 0.22 + Math.random() * 0.16;
        return 'keep';
      }
      e.cutLeg = 0;
      e.cutLegs = e.isMiniboss ? triangleDashes(e, world) : [aimDash(e, world)];
      enGarde(e, e.isMiniboss ? TUXEDO_ACE_EN_GARDE_SEC : TUXEDO_EN_GARDE_SEC);
      soundEngine.playRailSnap();
    } else if (e.dashState === 'telegraph') {
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      if (!e.isMiniboss && !e.cutLeg && e.dashTimer > TUXEDO_LOCK_SEC) e.cutLegs = [aimDash(e, world)];
      // Glides to where the line starts, and stands there for the last moment.
      const leg = e.cutLegs![e.cutLeg ?? 0];
      const left = Math.max(dt, e.dashTimer - 0.15);
      e.x += (leg.x1 - e.x) * Math.min(1, dt / left);
      e.y += (leg.y1 - e.y) * Math.min(1, dt / left);
      if (e.dashTimer <= 0) startDash(e, world);
    } else if (e.dashState === 'dash_slash') {
      const step = Math.min(dt, e.dashTimer ?? 0);
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * step, 0.7, 54, e.x);
      e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * step, 0.7, 54, 48, e.y);
      const cut = world.fencingCuts.find((h) => h.ownerEnemyId === e.id && h.dashLeft > 0);
      if (cut) {
        cut.x2 = e.x;
        cut.y2 = e.y;
        cut.dashLeft = Math.max(0, e.dashTimer);
      }
      if (Math.random() < dt * 26) {
        spawnParticle(world, e.x, e.y, -e.vx * 0.18, (Math.random() - 0.5) * 28, 2.2, 0.22, '#FDE68A', 0.9, 'spark');
      }
      if (e.dashTimer > 0) return 'keep';
      e.cutLeg = (e.cutLeg ?? 0) + 1;
      if (e.isElite && !e.isMiniboss && e.cutLeg === 1) {
        e.cutLegs!.push(crossDash(e, world, e.cutLegs![0]));
        enGarde(e, TUXEDO_EN_GARDE_SEC);
        return 'keep';
      }
      if (e.cutLeg < e.cutLegs!.length) {
        startDash(e, world);
        return 'keep';
      }
      // The set is drawn: an elite's cuts open together, an ace's one after another.
      world.fencingCuts
        .filter((h) => h.ownerEnemyId === e.id && h.held)
        .forEach((h, i) => {
          h.held = false;
          h.age = e.isMiniboss ? -i * TUXEDO_ACE_STAGGER_SEC : 0;
        });
      e.dashState = 'lunge';
      e.dashTimer = TUXEDO_LANCE_SEC;
      e.telegraphTimer = TUXEDO_LANCE_SEC;
      e.telegraphAngle = angleToPlayer;
      e.vx = 0;
      e.vy = 0;
    } else {
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      if (e.dashTimer > TUXEDO_LANCE_LOCK_SEC) e.telegraphAngle = angleToPlayer;
      if (e.dashTimer > 0) return 'keep';
      const aim = e.telegraphAngle;
      const lance = getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss));
      for (const off of e.isMiniboss ? [-0.16, 0, 0.16] : [0]) {
        spawnEnemyBullet(
          world,
          e.x + Math.cos(aim + off) * 18,
          e.y + Math.sin(aim + off) * 18,
          aim + off,
          TUXEDO_LANCE_SPEED,
          ENEMY_BULLET_RADII.void_lance,
          'void_lance',
          lance,
          3.8,
          undefined,
          undefined,
          false,
          'void_tuxedo'
        );
      }
      e.recoilTimer = 0.16;
      spawnBlastRing(world, e.x, e.y, 32, '#FDE68A', false);
      e.dashState = 'approach';
      e.cutLegs = undefined;
      e.fireCooldown = e.isMiniboss ? 3 : Math.max(2.3, 3 - world.wave * 0.06);
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, _totalTime, projectileOutlines) {
    const dashing = e.dashState === 'dash_slash';
    if (e.cutLegs && (dashing || e.dashState === 'telegraph')) {
      // Every dash still to come.
      const prog = dashing ? 1 : 1 - Math.min(1, e.telegraphTimer / TUXEDO_EN_GARDE_SEC);
      ctx.save();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = projectileOutlines
        ? `rgba(253, 230, 138, ${(0.52 + prog * 0.44).toFixed(2)})`
        : `rgba(221, 214, 254, ${(0.42 + prog * 0.5).toFixed(2)})`;
      for (const leg of e.cutLegs.slice((e.cutLeg ?? 0) + (dashing ? 1 : 0))) {
        const angle = Math.atan2(leg.y2 - leg.y1, leg.x2 - leg.x1);
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.moveTo(leg.x1, leg.y1);
        ctx.lineTo(leg.x2, leg.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(leg.x2 - Math.cos(angle - 0.55) * 14, leg.y2 - Math.sin(angle - 0.55) * 14);
        ctx.lineTo(leg.x2, leg.y2);
        ctx.lineTo(leg.x2 - Math.cos(angle + 0.55) * 14, leg.y2 - Math.sin(angle + 0.55) * 14);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (e.dashState === 'lunge') {
      const prog = 1 - e.telegraphTimer / TUXEDO_LANCE_SEC;
      ctx.save();
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.35 + prog * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.4 + prog * 1.4;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 230, e.y + Math.sin(e.telegraphAngle) * 230);
      ctx.stroke();
      ctx.restore();
    } else if (e.dashState === 'dash_slash') {
      // Crisp silver-violet fencing blade after-streak while slashing sideways
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
      ctx.lineWidth = e.isMiniboss ? 4.0 : 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x - e.vx * 0.14, e.y - e.vy * 0.14);
      ctx.stroke();
      ctx.restore();
    }
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 150 : e.isElite ? 116 : 98;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const aiming = e.dashState === 'telegraph' && e.telegraphTimer > 0;
    const dashing = e.dashState === 'dash_slash';
    const lean = dashing
      ? Math.max(-0.22, Math.min(0.22, e.vx * 0.00042))
      : Math.sin(totalTime * 3.8 + e.id) * 0.055;
    const bobY = dashing ? 0 : Math.sin(totalTime * 4.8 + e.id) * 3.0;
    const stretchX = dashing ? 1.14 : aiming ? 0.92 : 1;
    const stretchY = dashing ? 0.9 : aiming ? 1.06 : 1;

    // Rendered upright with aristocratic fencing lunge lean (matching upright portrait art!)
    ctx.rotate(lean);
    ctx.translate(hit.jitterX, bobY + rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const tuxedoFrame = dashing || (e.recoilTimer ?? 0) > 0 ? 2 : aiming ? 1 : 0;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false, tuxedoFrame);

    // Glinting brass monocle star-flare during En-Garde lunge telegraph
    if (aiming) {
      const prog = 1 - Math.min(1, e.telegraphTimer / TUXEDO_EN_GARDE_SEC);
      const flare = 5.5 + prog * 7.5 + Math.sin(totalTime * 28) * 1.4;
      const mx = drawW * 0.09;
      const my = oy + drawH * 0.28;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.94)';
      ctx.beginPath();
      ctx.moveTo(0, -flare);
      ctx.lineTo(flare * 0.24, -flare * 0.24);
      ctx.lineTo(flare, 0);
      ctx.lineTo(flare * 0.24, flare * 0.24);
      ctx.lineTo(0, flare);
      ctx.lineTo(-flare * 0.24, flare * 0.24);
      ctx.lineTo(-flare, 0);
      ctx.lineTo(-flare * 0.24, -flare * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.52, rec.flashFrac, '#FDE68A', e.isMiniboss ? 14 : 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};
