/**
 * Ascension 6: who does which trick, when one starts, and its clock (docs/ENEMY_RULES.md).
 * A trick ends with the cat that started it, so shooting the cat is always an answer.
 */
import { getScaledEnemyAttack } from '../enemies/scaling';
import type { EngineRuntime } from '../engine/runtime';
import { soundEngine } from '../audio';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import { ENEMY_BULLET_RADII, spawnEnemyBullet } from '../world/enemyBullets';
import { spawnBlastRing } from '../world/effects';
import type { EnemyKind, EnemyUnit } from '../world/enemyTypes';
import type { EngineWorldState } from '../world/worldTypes';
import { calicoTrick, siameseTrick, tabbyTrick } from './act1Tricks';
import { caracalTrick, lynxTrick, tortieTrick } from './act2Tricks';
import { bastionTrick, birmanTrick, choirHawkTrick, sphynxTrick } from './act3Tricks';
import { maineCoonTrick, mawLynxTrick, ocularTrick } from './mawTricks';
import { gargoyleTrick, impTrick, warlockTrick } from './sanctumTricks';
import { fangTrick, skitterTrick, weaverTrick } from './spiderTricks';
import { koratTrick, munchkinTrick, persianTrick } from './treasuryTricks';
import { cardBouncerTrick, cardDealerTrick, cardPartnerTrick } from './rookTricks';
import { eclipseTrick, tuxedoTrick } from './nyxTricks';
import { ring } from './trickKit';
import type { Trick, TrickState } from './trickTypes';

export const TRICKS: Partial<Record<EnemyKind, Trick>> = {
  tabby_scout: tabbyTrick,
  calico_bomber: calicoTrick,
  siamese_sniper: siameseTrick,
  spider_skitter: skitterTrick,
  spider_weaver: weaverTrick,
  spider_fang: fangTrick,
  magma_lynx: lynxTrick,
  magma_tortie: tortieTrick,
  magma_caracal: caracalTrick,
  hell_imp: impTrick,
  hell_gargoyle: gargoyleTrick,
  hell_warlock: warlockTrick,
  void_sphynx: sphynxTrick,
  light_bastion_shorthair: bastionTrick,
  light_oracle_birman: birmanTrick,
  light_seraph_ragdoll: choirHawkTrick,
  eldritch_mawcat: mawLynxTrick,
  void_maine_coon: maineCoonTrick,
  eldritch_ocular: ocularTrick,
  vault_munchkin: munchkinTrick,
  vault_persian: persianTrick,
  vault_korat: koratTrick,
  card_partner: cardPartnerTrick,
  card_bouncer: cardBouncerTrick,
  card_dealer: cardDealerTrick,
  void_eclipse: eclipseTrick,
  void_tuxedo: tuxedoTrick,
};

/** Seconds between two tricks, and before the first of a wave. */
export const TRICK_REST_SEC = { min: 1.5, max: 3.5 };
/** An ace winds up faster. It fires no extra bullets. */
const ACE_WARN = 0.85;

function restBeforeNext(w: EngineWorldState): void {
  w.trickRest = TRICK_REST_SEC.min + Math.random() * (TRICK_REST_SEC.max - TRICK_REST_SEC.min);
}

/** Between two attacks, on screen, and free to act. */
function isReady(w: EngineWorldState, e: EnemyUnit): boolean {
  const b = w.arenaBounds;
  return (
    e.hp > 0 &&
    !e.pendingRemoval &&
    TRICKS[e.kind] !== undefined &&
    e.id !== w.lastTrickBy &&
    e.stateTimer > 1.2 &&
    e.telegraphTimer <= 0 &&
    (e.burstShotsLeft ?? 0) <= 0 &&
    (e.echoTimer ?? 0) <= 0 &&
    (e.frozenTimer ?? 0) <= 0 &&
    (e.dashState === undefined || e.dashState === 'approach') &&
    e.x > b.minX + 40 && e.x < b.maxX - 40 && e.y > b.minY + 36 && e.y < b.maxY - 40
  );
}

export function startTrick(w: EngineWorldState, e: EnemyUnit): TrickState {
  const trick = TRICKS[e.kind]!;
  const s: TrickState = {
    kind: e.kind,
    ownerId: e.id,
    t: -trick.warn * (e.isElite || e.isMiniboss ? ACE_WARN : 1),
    free: false,
    done: false,
    x: e.x,
    y: e.y,
    angle: 0,
    side: 1,
    points: [],
    meter: 0,
    attack: getScaledEnemyAttack('elite_shot', w.activeEncounter?.act ?? 1),
  };
  e.vx = 0;
  e.vy = 0;
  trick.begin?.({ w, e, s });
  w.trick = s;
  w.lastTrickBy = e.id;
  soundEngine.playThermalCharge();
  return s;
}

/** True while the cat performs, so its usual behaviour waits. */
export function isPerforming(w: EngineWorldState, e: EnemyUnit): boolean {
  return w.trick !== null && w.trick.ownerId === e.id && !w.trick.free;
}

/** Runs the trick in the air, or picks the next cat to do one. */
export function tickTricks(rt: EngineRuntime, dt: number, mayStart: boolean): void {
  const w = rt.world;
  const s = w.trick;
  if (!s) {
    const enc = w.activeEncounter;
    if (!mayStart || (enc?.ascension ?? 0) < 6 || enc?.isBossNode || enc?.flight) return;
    w.trickRest -= dt;
    if (w.trickRest > 0) return;
    const ready = w.enemies.filter((e) => isReady(w, e));
    if (ready.length > 0) startTrick(w, ready[Math.floor(Math.random() * ready.length)]);
    return;
  }

  const e = w.enemies.find((cat) => cat.id === s.ownerId);
  if (!e || e.hp <= 0 || e.pendingRemoval) {
    w.trick = null;
    restBeforeNext(w);
    return;
  }
  if (!s.free && (e.frozenTimer ?? 0) > 0) return;

  const trick = TRICKS[s.kind]!;
  const before = s.t;
  s.t += dt;
  trick.step({
    w,
    e,
    s,
    dt,
    hits: (time) => before < time && s.t >= time,
    hurt: (mult = 1) =>
      rt.damagePlayer(Math.round(s.attack.damage * mult), s.attack.accuracy, false, false, `${s.kind}.trick`),
    hurtCats: (x, y, radius, share) => {
      spawnBlastRing(w, x, y, radius, trick.color, false);
      for (const cat of w.enemies) {
        if (cat.hp <= 0 || cat.pendingRemoval || cat.kind.startsWith('boss_')) continue;
        if (Math.hypot(cat.x - x, cat.y - y) > radius + cat.radius) continue;
        dealEnemyDamage(w, cat, Math.round(cat.maxHp * share), undefined, 0, 'secondary');
        if (cat.hp <= 0) rt.onEnemyDeath(cat);
      }
    },
    shoot: (x, y, angle, speed, style, lifetime) =>
      spawnEnemyBullet(
        w, x, y, angle, speed, ENEMY_BULLET_RADII[style], style, s.attack, lifetime, undefined, undefined, false, s.kind
      ),
  });
  if (!s.done && s.t < trick.lasts) return;
  if (!s.free) e.fireCooldown = Math.max(e.fireCooldown, 0.9);
  w.trick = null;
  restBeforeNext(w);
}

export function renderTrick(ctx: CanvasRenderingContext2D, w: EngineWorldState): void {
  const s = w.trick;
  const e = s && w.enemies.find((cat) => cat.id === s.ownerId);
  if (!s || !e) return;
  const trick = TRICKS[s.kind]!;
  if (s.t < 0) {
    const left = Math.min(1, -s.t / trick.warn);
    ring(ctx, e.x, e.y, e.radius + 8 + left * 34, trick.color, 3, 0.9);
  }
  trick.draw(ctx, { w, e, s });
}
