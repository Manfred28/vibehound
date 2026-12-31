/**
 * The sky rules of the flight logs (docs/CHALLENGE_RULES.md): clock, coughing engine, plates,
 * mail barge, cold front and beat. Nothing here runs unless the encounter carries `flight` rules.
 */
import { CHILL_MODE_RULES } from '../ascension';
import { soundEngine } from '../audio';
import {
  distToPlayerHitbox,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_SPEED_MULT,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnFloatingText,
  spawnParticle,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import type { FlightReport, FlightRules, ProjectileArchetype, WaveModifierHudInfo } from '../types';
import { downPlayer } from './playerDamage';
import type { EngineRuntime } from './runtime';
import { createWingmate, tickWingmate, type Wingmate } from './wingmate';

export interface MailBarge {
  x: number;
  y: number;
  dir: 1 | -1;
  hull: number;
  healLeft: number;
  hitFlash: number;
}

export interface FlightSky {
  clockLeft: number;
  clockGained: number;
  /** Seconds of gun time left after the last roll. */
  engineSec: number;
  rollsSeen: number;
  silentSec: number;
  aliveSec: number;
  barge: MailBarge | null;
  beatTimer: number;
  /** Beats so far: where the pattern stands. */
  beatCount: number;
  /** Seconds until the next warm gust. */
  gustLeft: number;
  beatsDodged: number;
  attacksCancelled: number;
  killsByAcid: number;
  killsByOther: number;
  lastHitAcid: boolean;
  /** Seconds the cloud has been coming down, set back by each cleared wave. */
  cloudSec: number;
  cloudWave: number;
  windLeft: number;
  parts: FallingPart[];
  partsCaught: number;
  /** Seconds since the spring ran out. */
  slackSec: number;
  springEmpty: boolean;
  wingmate: Wingmate | null;
}

export interface FallingPart {
  /** Seconds of wind left when it drops. */
  dropsAt: number;
  x: number;
  y: number;
  spin: number;
  state: 'waiting' | 'falling' | 'done';
}

export const BARGE_RING = 135;
export const BARGE_RADIUS = 46;
const BARGE_HEAL_PER_SEC = 2;
const BARGE_SHOT_EVERY_SEC = 1.7;
const EMPTY_CLOCK_DRAIN_PER_SEC = 2;
const BOSS_PLATE_LOCK_SEC = 10;
const PLATE_LETS_THROUGH = 0.2;
export const FRONT_CHILL = 4;
const CHILL_AFTER_THAW = 3;

const CLOUD_RELIEF_SEC = 8;
const PART_FALL_SPEED = 85;
const PART_CATCH_RADIUS = 52;
const SLACK_STEP_SEC = 5;
const SLACK_SPEED_PER_STEP = 0.05;

/** Spread out so that two parts in a row are never on the same side. */
const layOutParts = (sec: number, count: number): FallingPart[] =>
  Array.from({ length: count }, (_, i) => ({
    dropsAt: sec - 2 - (i * (sec - 9)) / count,
    x: 140 + ((i * 0.618 + 0.35) % 1) * (WORLD_W - 280),
    y: 0,
    spin: i,
    state: 'waiting',
  }));

const ACID: ReadonlySet<ProjectileArchetype> = new Set<ProjectileArchetype>(['vitriol']);

const rulesOf = (w: EngineWorldState): FlightRules | undefined => w.activeEncounter?.flight;
const isBoss = (e: EnemyUnit) => e.kind.startsWith('boss_');

export function createFlightSky(rules: FlightRules | undefined): FlightSky | null {
  if (!rules) return null;
  return {
    clockLeft: rules.clock?.sec ?? rules.spring?.sec ?? 0,
    clockGained: 0,
    engineSec: 0,
    rollsSeen: 0,
    silentSec: 0,
    aliveSec: 0,
    barge: rules.barge
      ? { x: 260, y: 330, dir: 1, hull: rules.barge.hull, healLeft: rules.barge.heal, hitFlash: 0 }
      : null,
    beatTimer: rules.beat?.pattern[0] ?? 0,
    beatCount: 0,
    gustLeft: rules.front?.gustSec ?? 0,
    beatsDodged: 0,
    attacksCancelled: 0,
    killsByAcid: 0,
    killsByOther: 0,
    lastHitAcid: false,
    cloudSec: 0,
    cloudWave: 1,
    windLeft: rules.wind?.sec ?? 0,
    parts: rules.wind ? layOutParts(rules.wind.sec, rules.wind.parts) : [],
    partsCaught: 0,
    slackSec: 0,
    springEmpty: false,
    wingmate: rules.wingmate ? createWingmate(rules.wingmate) : null,
  };
}

/** Seconds from the last beat to the next. */
export function getBeatSec(w: EngineWorldState): number {
  const pattern = rulesOf(w)?.beat?.pattern;
  return pattern ? pattern[(w.flightSky?.beatCount ?? 0) % pattern.length] : 1;
}

/** Return to Sender: a shot that has not bounced yet does only part of its damage. */
export function getShotDamage(w: EngineWorldState, damage: number, bounced: boolean): number {
  const mult = rulesOf(w)?.directShotMult;
  return bounced || !mult ? damage : Math.max(1, Math.round(damage * mult));
}

/** Every hit taken costs time once the clock says so. */
export function noteFlightHullHit(w: EngineWorldState): void {
  const cost = rulesOf(w)?.clock?.hitCost;
  const sky = w.flightSky;
  if (!cost || !sky || sky.clockLeft <= 0) return;
  sky.clockLeft = Math.max(0, sky.clockLeft - cost);
  spawnFloatingText(w, w.player.x, w.player.y - 44, `-${cost} s`, '#F87171', 1);
}

/** Whether the guns fire, and how fast. 0 is silence. */
export function getGunRate(w: EngineWorldState): number {
  const engine = rulesOf(w)?.engine;
  if (!engine) return 1;
  return (w.flightSky?.engineSec ?? 0) > 0 ? engine.rate : 0;
}

/** How fast the boss moves and attacks: the log's own pace, Chill Mode pacing, and faster once the spring is slack. */
export function getBossPace(w: EngineWorldState): number {
  const pace =
    (rulesOf(w)?.enemyPace ?? 1) *
    (w.activeEncounter?.chillMode ? CHILL_MODE_RULES.bossPaceMult : 1);
  const slack = w.flightSky?.slackSec ?? 0;
  return slack > 0 ? pace * (1 + SLACK_SPEED_PER_STEP * Math.ceil(slack / SLACK_STEP_SEC)) : pace;
}

/** The wind has to blow itself out before the fight can end. */
export const isWindBlowing = (w: EngineWorldState): boolean => (w.flightSky?.windLeft ?? 0) > 0;

/** Lower edge of the cloud, or null when the sky is open. */
export function getCloudEdge(w: EngineWorldState): number | null {
  const sky = w.flightSky;
  const cloud = rulesOf(w)?.closingSky;
  if (!sky || !cloud) return null;
  const t = Math.max(0, Math.min(1, (sky.cloudSec - cloud.fromSec) / (cloud.toSec - cloud.fromSec)));
  const { minY, maxY } = w.arenaBounds;
  return t > 0 ? minY + (maxY - minY) * cloud.share * t : null;
}

/** A plate is closed until it carries enough acid. A boss's plate stays open once melted. */
export function hasClosedPlate(w: EngineWorldState, e: EnemyUnit): boolean {
  const plate = rulesOf(w)?.plate;
  if (!plate) return false;
  if (isBoss(e)) return !e.plateOpen;
  return (e.corrodedStacks ?? 0) < plate.stacks || (e.corrodedTimer ?? 0) <= 0;
}

export const getPlateMult = (w: EngineWorldState, e: EnemyUnit): number =>
  hasClosedPlate(w, e) ? PLATE_LETS_THROUGH : 1;

export function noteFlightHit(w: EngineWorldState, archetype: ProjectileArchetype | undefined): void {
  if (w.flightSky) w.flightSky.lastHitAcid = archetype !== undefined && ACID.has(archetype);
}

export function noteFlightKill(w: EngineWorldState): void {
  const sky = w.flightSky;
  if (!sky) return;
  if (sky.lastHitAcid) sky.killsByAcid += 1;
  else sky.killsByOther += 1;
}

/** The cold front: everyone is fast until they carry enough Chill, then exactly normal. */
export function getFrontSpeed(w: EngineWorldState, e: EnemyUnit): number | null {
  const front = rulesOf(w)?.front;
  if (!front || isBoss(e)) return null;
  const cold = (e.rimeTimer ?? 0) > 0 && (e.rimeStacks ?? 0) >= FRONT_CHILL;
  return cold ? 1 : front.speed;
}

/** In the front a thawed or shattered enemy keeps some Chill, so playing well is never punished. */
export function keepChillAfterThaw(w: EngineWorldState, e: EnemyUnit): void {
  if (!rulesOf(w)?.front || isBoss(e)) return;
  e.rimeStacks = CHILL_AFTER_THAW;
  e.rimeTimer = 5;
}

export function noteBossFrozen(w: EngineWorldState): void {
  if (rulesOf(w)?.front && w.flightSky) w.flightSky.attacksCancelled += 1;
}

/** Enemies that would rather shoot at the barge, or only on the beat, do not fire on their own. */
export function holdsOwnFire(w: EngineWorldState, e: EnemyUnit): boolean {
  const rules = rulesOf(w);
  if (!rules) return false;
  if (rules.front && isBoss(e)) return (e.frostboundTimer ?? 0) > 0;
  if (rules.beat) return true;
  return targetsBarge(w, e);
}

function targetsBarge(w: EngineWorldState, e: EnemyUnit): boolean {
  const barge = w.flightSky?.barge;
  if (!barge) return false;
  const hunters = rulesOf(w)?.barge?.hunters;
  if (hunters && (e.isElite || e.isMiniboss)) return true;
  if (hunters === 'heavy' && e.kind === w.biomeRegularKinds[1]) return true;
  const toBarge = Math.hypot(barge.x - e.x, barge.y - e.y);
  return toBarge < Math.hypot(w.player.x - e.x, w.player.y - e.y);
}

function drainHull(rt: EngineRuntime, amount: number): void {
  const w = rt.world;
  const p = w.player;
  p.hp = Math.max(0, p.hp - amount);
  w.stageDamageTakenHull += amount;
  if (p.hp <= 0) downPlayer(rt);
}

function tickCloud(rt: EngineRuntime, sky: FlightSky, dt: number): void {
  const w = rt.world;
  const cloud = rulesOf(w)?.closingSky;
  if (!cloud) return;
  sky.cloudSec = Math.min(cloud.toSec, sky.cloudSec + dt);
  if (w.wave !== sky.cloudWave) {
    sky.cloudWave = w.wave;
    sky.cloudSec = Math.max(0, sky.cloudSec - CLOUD_RELIEF_SEC);
  }
  const edge = getCloudEdge(w);
  if (edge !== null && w.player.y < edge) drainHull(rt, cloud.drain * dt);
}

function tickWind(w: EngineWorldState, sky: FlightSky, dt: number): void {
  if (sky.windLeft <= 0) return;
  sky.windLeft = Math.max(0, sky.windLeft - dt);
  const p = w.player;
  const { minX, maxX, minY, maxY } = w.arenaBounds;
  // Gusts swing from side to side and always lift a little, toward the cloud.
  const gust = Math.sin(sky.windLeft * 0.9) * 85;
  w.crosswindDir = gust < 0 ? -1 : 1;
  w.crosswindStrength = sky.windLeft > 0 ? Math.abs(gust) : 0;
  p.y = Math.max(minY + 20, p.y - 30 * dt);
  for (const part of sky.parts) {
    if (part.state === 'done') continue;
    if (part.state === 'waiting') {
      if (sky.windLeft > part.dropsAt) continue;
      part.state = 'falling';
      part.y = minY - 20;
    }
    part.y += PART_FALL_SPEED * dt;
    part.x = Math.max(minX + 40, Math.min(maxX - 40, part.x + gust * 0.35 * dt));
    part.spin += dt * 2;
    if (Math.hypot(part.x - p.x, part.y - p.y) < PART_CATCH_RADIUS) {
      part.state = 'done';
      sky.partsCaught += 1;
      soundEngine.playBeatBell();
      spawnFloatingText(w, p.x, p.y - 34, `${sky.partsCaught}`, '#FDE68A', 0.9);
    } else if (part.y > maxY + 30) {
      part.state = 'done';
    }
  }
}

function tickSpring(w: EngineWorldState, sky: FlightSky, dt: number): void {
  if (!rulesOf(w)?.spring || w.enemies.length === 0) return;
  sky.clockLeft = Math.max(0, sky.clockLeft - dt);
  if (sky.clockLeft > 0) return;
  sky.springEmpty = true;
  sky.slackSec += dt;
}

const PLAIN_SHOT = { damage: 9, accuracy: 100, isHeavy: false, isBoss: false };

function spawnRollThroughPropwash(w: EngineWorldState, x: number, y: number, dashX: number, dashY: number): void {
  const px = -dashY;
  const py = dashX;
  for (const sgn of [-1, 1] as const) {
    spawnParticle(
      w,
      x + px * sgn * 4,
      y + py * sgn * 4,
      -dashX * 48 + px * sgn * 72,
      -dashY * 48 + py * sgn * 72,
      3.1,
      0.22,
      sgn === 1 ? '#E0F2FE' : '#F8FAFC',
      0.88,
      'smoke'
    );
  }
}

function tickClock(rt: EngineRuntime, sky: FlightSky, dt: number): void {
  const w = rt.world;
  const clock = rulesOf(w)?.clock;
  if (!clock) return;
  const p = w.player;
  if (p.dashTimer > 0) {
    for (let i = 0; i < ENEMY_BULLET_CAP && sky.clockGained < clock.gainCap; i += 1) {
      const b = w.enemyBullets[i];
      if (!b.active || b.rolledThrough || distToPlayerHitbox(p, b.x, b.y) > b.radius + 10) continue;
      b.rolledThrough = true;
      spawnRollThroughPropwash(w, b.x, b.y, p.dashDirX, p.dashDirY);
      sky.clockGained += 1;
      sky.clockLeft += 1;
      spawnFloatingText(w, p.x, p.y - 30, '+1 s', '#7DD3FC', 0.9);
    }
  }
  if (sky.clockLeft > 0) {
    sky.clockLeft = Math.max(0, sky.clockLeft - dt);
    return;
  }
  drainHull(rt, EMPTY_CLOCK_DRAIN_PER_SEC * dt);
}

/** Marks the bullets the plane is rolling through right now, once each, and counts them. */
function rollThroughBullets(w: EngineWorldState): number {
  const p = w.player;
  if (p.dashTimer <= 0) return 0;
  let count = 0;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = w.enemyBullets[i];
    if (!b.active || b.rolledThrough || distToPlayerHitbox(p, b.x, b.y) > b.radius + 10) continue;
    b.rolledThrough = true;
    spawnRollThroughPropwash(w, b.x, b.y, p.dashDirX, p.dashDirY);
    count += 1;
  }
  return count;
}

/** A warm gust: nobody stays cold, so the frost bars have to be filled again. */
function tickGust(w: EngineWorldState, sky: FlightSky, dt: number): void {
  const gustSec = rulesOf(w)?.front?.gustSec;
  if (!gustSec || w.enemies.length === 0) return;
  sky.gustLeft -= dt;
  if (sky.gustLeft > 0) return;
  sky.gustLeft += gustSec;
  spawnFloatingText(w, w.player.x, w.player.y - 44, 'Warm gust', '#FDBA74', 1.1);
  for (const e of w.enemies) {
    if (isBoss(e) || (e.frozenTimer ?? 0) > 0) continue;
    e.rimeStacks = 0;
    e.rimeTimer = 0;
  }
}

function tickEngine(w: EngineWorldState, sky: FlightSky, dt: number): void {
  const engine = rulesOf(w)?.engine;
  if (!engine) return;
  sky.engineSec = Math.max(0, sky.engineSec - dt);
  if (w.dashesUsed !== sky.rollsSeen) {
    sky.rollsSeen = w.dashesUsed;
    sky.engineSec = engine.sec;
  }
  if (engine.throughSec && rollThroughBullets(w) > 0) sky.engineSec = engine.throughSec;
  if (w.enemies.length > 0) {
    sky.aliveSec += dt;
    if (sky.engineSec <= 0) sky.silentSec += dt;
  }
}

function tickBarge(rt: EngineRuntime, sky: FlightSky, dt: number): void {
  const w = rt.world;
  const barge = sky.barge;
  if (!barge) return;
  barge.hitFlash = Math.max(0, barge.hitFlash - dt);
  barge.x += barge.dir * 26 * dt;
  if (barge.x > WORLD_W - 260) barge.dir = -1;
  if (barge.x < 260) barge.dir = 1;

  const p = w.player;
  if (
    p.hp < p.maxHp &&
    barge.healLeft > 0 &&
    Math.hypot(p.x - barge.x, p.y - barge.y) < BARGE_RING
  ) {
    const heal = Math.min(BARGE_HEAL_PER_SEC * dt, barge.healLeft, p.maxHp - p.hp);
    barge.healLeft -= heal;
    p.hp += heal;
  }

  for (const e of w.enemies) {
    if (e.hp <= 0 || !targetsBarge(w, e) || (e.frozenTimer ?? 0) > 0) continue;
    e.bargeShotTimer = (e.bargeShotTimer ?? BARGE_SHOT_EVERY_SEC) - dt;
    if (e.bargeShotTimer > 0) continue;
    e.bargeShotTimer = BARGE_SHOT_EVERY_SEC;
    const angle = Math.atan2(barge.y - e.y, barge.x - e.x);
    spawnEnemyBullet(w, e.x, e.y, angle, 230, 6, 'crimson_orb', PLAIN_SHOT, 6.5, undefined, undefined, false, e.kind);
  }

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = w.enemyBullets[i];
    if (!b.active || Math.hypot(b.x - barge.x, (b.y - barge.y) * 1.6) > BARGE_RADIUS + b.radius) continue;
    b.active = false;
    w.activeEnemyBulletCount = Math.max(0, w.activeEnemyBulletCount - 1);
    barge.hull = Math.max(0, barge.hull - b.damage);
    barge.hitFlash = 0.15;
  }
  if (barge.hull <= 0) {
    spawnBlastRing(w, barge.x, barge.y, 160, '#F97316', true);
    downPlayer(rt);
  }
}

function regrowPlate(w: EngineWorldState, e: EnemyUnit, regrowSec: number, dt: number): void {
  e.plateOpenSec = hasClosedPlate(w, e) ? 0 : (e.plateOpenSec ?? 0) + dt;
  if (e.plateOpenSec < regrowSec) return;
  e.plateOpenSec = 0;
  e.corrodedStacks = 0;
  spawnFloatingText(w, e.x, e.y - e.radius - 18, 'New plate', '#CBD5E1', 0.9);
}

function tickPlates(w: EngineWorldState, dt: number): void {
  const plate = rulesOf(w)?.plate;
  if (!plate) return;
  for (const e of w.enemies) {
    if (e.hp <= 0) continue;
    if (!isBoss(e)) {
      if (plate.regrowSec) regrowPlate(w, e, plate.regrowSec, dt);
      continue;
    }
    // One plate per third of the hull. Each new one is sealed for a while.
    const third = Math.min(2, Math.floor((1 - e.hp / e.maxHp) * 3));
    if (third > (e.plateIndex ?? 0)) {
      e.plateIndex = third;
      e.plateOpen = false;
      e.plateLockTimer = BOSS_PLATE_LOCK_SEC;
      e.corrodedStacks = 0;
      spawnFloatingText(w, e.x, e.y - e.radius - 18, 'New plate', '#CBD5E1', 1.1);
    }
    e.plateLockTimer = Math.max(0, (e.plateLockTimer ?? 0) - dt);
    if (e.plateOpen) continue;
    if (e.plateLockTimer > 0) {
      e.corrodedStacks = Math.min(e.corrodedStacks ?? 0, plate.stacks - 1);
    } else if ((e.corrodedStacks ?? 0) >= plate.stacks) {
      e.plateOpen = true;
      spawnBlastRing(w, e.x, e.y, e.radius + 40, '#A3E635', true, 'acid');
      soundEngine.playArmorBreak();
    }
  }
}

/** Plain shots, timed to land exactly one beat later: half at the plane, half ahead of it. */
function tickBeat(w: EngineWorldState, sky: FlightSky, dt: number): void {
  const beat = rulesOf(w)?.beat;
  if (!beat) return;
  const p = w.player;
  sky.beatsDodged += rollThroughBullets(w);
  const before = sky.beatTimer;
  sky.beatTimer -= dt;
  if (before > beat.bellSec && sky.beatTimer <= beat.bellSec) soundEngine.playBeatBell();
  if (sky.beatTimer > 0) return;
  sky.beatCount += 1;
  const beatSec = getBeatSec(w);
  sky.beatTimer += beatSec;

  const ab = w.arenaBounds;
  const ready = w.enemies.filter(
    (e) =>
      e.hp > 0 &&
      (e.frozenTimer ?? 0) <= 0 &&
      e.x > ab.minX && e.x < ab.maxX && e.y > ab.minY && e.y < ab.maxY
  );
  for (let i = 0; i < beat.shots && ready.length > 0; i += 1) {
    const e = ready[i % ready.length];
    const lead = i % 2 === 0 ? 0 : beatSec * 0.75;
    // From the fifth on, shots land beside the plane, so stepping aside is no longer enough.
    const side = i < 4 ? 0 : i % 4 < 2 ? 46 : -46;
    const tx = p.x + p.vx * lead + side;
    const ty = p.y + p.vy * lead;
    const dist = Math.hypot(tx - e.x, ty - e.y);
    const speed = Math.max(120, Math.min(400, dist / beatSec));
    spawnEnemyBullet(
      w, e.x, e.y, Math.atan2(ty - e.y, tx - e.x), speed / ENEMY_BULLET_SPEED_MULT,
      7, 'solar_orb', PLAIN_SHOT, 6.5, undefined, undefined, false, e.kind
    );
    e.recoilTimer = 0.12;
  }
}

export function tickFlightSky(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const sky = w.flightSky;
  if (!sky || !rt.running || w.victoryExitSec > 0 || w.bossLootWindowSec > 0 || w.bossIntroHoldTimer > 0) return;
  tickEngine(w, sky, dt);
  tickPlates(w, dt);
  tickGust(w, sky, dt);
  tickBeat(w, sky, dt);
  tickWind(w, sky, dt);
  tickSpring(w, sky, dt);
  tickBarge(rt, sky, dt);
  tickWingmate(rt, getCloudEdge(w), dt);
  if (rt.running) tickCloud(rt, sky, dt);
  if (rt.running) tickClock(rt, sky, dt);
}

export function getFlightReport(w: EngineWorldState): FlightReport | undefined {
  const sky = w.flightSky;
  if (!sky) return undefined;
  return {
    clockLeft: sky.clockLeft,
    bargeHull: sky.barge?.hull,
    silentSec: sky.silentSec,
    aliveSec: sky.aliveSec,
    beatsDodged: sky.beatsDodged,
    attacksCancelled: sky.attacksCancelled,
    partsCaught: sky.partsCaught,
    springEmpty: sky.springEmpty,
    acidOnly: sky.killsByAcid > 0 && sky.killsByOther === 0,
  };
}

function formatClock(sec: number): string {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The plaque over the fight, with a gauge for the rules that have one. */
export function getFlightPlaque(w: EngineWorldState): WaveModifierHudInfo | null {
  const rules = rulesOf(w);
  if (!rules?.twist) return null;
  const sky = w.flightSky;
  const plaque: WaveModifierHudInfo = {
    id: 'flight_log',
    name: rules.twist.name,
    shortRule: rules.twist.rule,
    staysWithBoss: Boolean(rules.plate || rules.front || rules.spring),
  };
  if (!sky) return plaque;
  if (rules.clock) {
    return {
      ...plaque,
      statusLabel: sky.clockLeft > 0 ? formatClock(sky.clockLeft) : 'Out of time',
      progress: Math.min(1, sky.clockLeft / rules.clock.fullSec),
    };
  }
  if (rules.spring) {
    return {
      ...plaque,
      statusLabel: sky.clockLeft > 0 ? `${Math.ceil(sky.clockLeft)} s` : 'Run down',
      progress: Math.min(1, sky.clockLeft / rules.spring.fullSec),
    };
  }
  if (rules.wind) {
    return {
      ...plaque,
      statusLabel: `${sky.partsCaught} of ${rules.wind.parts}`,
      progress: sky.windLeft / rules.wind.sec,
    };
  }
  if (rules.engine) {
    return { ...plaque, progress: Math.min(1, sky.engineSec / (rules.engine.throughSec ?? rules.engine.sec)) };
  }
  if (rules.front?.gustSec) return { ...plaque, progress: Math.max(0, sky.gustLeft) / rules.front.gustSec };
  if (sky.barge && rules.barge) {
    return {
      ...plaque,
      statusLabel: `Barge ${Math.ceil(sky.barge.hull)}`,
      progress: sky.barge.hull / rules.barge.fullHull,
    };
  }
  if (rules.beat) return { ...plaque, progress: 1 - Math.max(0, sky.beatTimer) / getBeatSec(w) };
  return plaque;
}
