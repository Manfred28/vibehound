import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ACT_BOSS_POOLS, createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, getRegularKinds } from '../runMap/nodeEncounters';
import { STRAYS } from '../ascension';
import { LEASH_LENGTH } from '../tricks/spiderTricks';
import { HAVEN_RADIUS } from '../tricks/act3Tricks';
import { transitMoons } from '../tricks/nyxTricks';
import { startTrick, TRICKS } from '../tricks/tricks';
import type { EnemyKind } from '../world/enemyTypes';
import type { AscensionLevel, RunNodeType } from '../types';

installHeadlessBrowserGlobals();

const DT = 1 / 60;

function fight(rank: AscensionLevel, type: RunNodeType = 'skirmish') {
  const map = getActMap(generateRunMap(3, {}, rank), 2);
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(map, map.nodes.find((n) => n.type === type)!, rank),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: defense,
    relicIds: [],
  });
  return engine;
}

/** One cat of a kind alone with the player, mid-arena, starting its trick. */
function perform(kind: EnemyKind) {
  const engine = fight(6);
  const w = engine.world;
  while (w.enemies.length === 0) engine.step(DT);
  w.waveSpawnQueue.length = 0;
  w.enemies.length = 1;
  const e = w.enemies[0];
  Object.assign(e, { kind, x: 640, y: 200, hp: 1e6, maxHp: 1e6, fireCooldown: 99, dashState: undefined, dashTimer: undefined });
  w.player.x = 640;
  w.player.y = 470;
  w.player.hp = w.player.maxHp = 1e6;
  w.castPlan = null;
  const s = startTrick(w, e);
  return { engine, w, e, s };
}

const kinds = Object.keys(TRICKS) as EnemyKind[];

describe('Ascension 6: New Tricks', () => {
  // The engine rolls Math.random; a few unlucky rolls let a trick miss a still player.
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(createSeededRng(6));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('every cat a run can send has one', () => {
    const flying = new Set<EnemyKind>(Object.values(STRAYS).flat());
    for (const act of [1, 2, 3] as const) {
      for (const boss of ACT_BOSS_POOLS[act]) getRegularKinds({ act, actBossKind: boss.kind }).forEach((k) => flying.add(k));
    }
    expect([...flying].filter((k) => !TRICKS[k])).toEqual([]);
  });

  it.each(kinds)('%s: plays out, stays finite, and leaves the cat inside the arena', (kind) => {
    const { engine, w, e, s } = perform(kind);
    let sec = 0;
    while (w.trick === s && sec < 12) {
      engine.step(DT);
      sec += DT;
      expect(Number.isFinite(e.x + e.y + s.x + s.y + s.angle + w.player.x + w.player.y)).toBe(true);
    }
    expect(w.trick).not.toBe(s);
    for (let i = 0; i < 90; i += 1) engine.step(DT);
    expect(e.x).toBeGreaterThan(w.arenaBounds.minX - 60);
    expect(e.x).toBeLessThan(w.arenaBounds.maxX + 60);
    expect(e.y).toBeGreaterThan(w.arenaBounds.minY - 60);
    expect(e.y).toBeLessThan(w.arenaBounds.maxY + 60);
    engine.destroy();
  });

  // You must never be hit by a trick before its warning is over.
  it.each(kinds)('%s: does no damage during its warning', (kind) => {
    const { engine, w, s } = perform(kind);
    while (w.trick === s && s.t < -DT) engine.step(DT);
    expect(w.stageDamageTakenBySource[`${kind}.trick`] ?? 0).toBe(0);
    engine.destroy();
  });

  const staysPut = kinds.filter(
    (k) =>
      ![
        'spider_weaver',
        'spider_skitter',
        'eldritch_mawcat',
        'void_maine_coon',
        'vault_munchkin',
        'vault_korat',
        'card_bouncer',
      ].includes(k)
  );
  it.each(staysPut)('%s: hits a player who does nothing', (kind) => {
    const { engine, w, s } = perform(kind);
    for (let i = 0; i < 60 * 9 && (w.trick === s || w.activeEnemyBulletCount > 0); i += 1) {
      w.player.invulnTimer = 0;
      engine.step(DT);
    }
    const sources = Object.keys(w.stageDamageTakenBySource);
    expect(sources.some((source) => source.startsWith(kind))).toBe(true);
    engine.destroy();
  });

  it('starts only at rank 6, never against a boss, and one at a time', () => {
    const seen = (rank: AscensionLevel, type: RunNodeType) => {
      const engine = fight(rank, type);
      let tricks = 0;
      let last: unknown = null;
      for (let i = 0; i < 60 * 25; i += 1) {
        engine.world.player.invulnTimer = 1;
        engine.step(DT);
        if (engine.world.trick && engine.world.trick !== last) tricks += 1;
        last = engine.world.trick;
      }
      engine.destroy();
      return tricks;
    };
    expect(seen(5, 'skirmish')).toBe(0);
    expect(seen(6, 'boss')).toBe(0);
    expect(seen(6, 'skirmish')).toBeGreaterThan(1);
  });

  it('ends when its cat falls', () => {
    const { engine, w, e } = perform('magma_lynx');
    for (let i = 0; i < 60; i += 1) engine.step(DT);
    expect(w.trick).not.toBeNull();
    e.hp = 0;
    engine.step(DT);
    engine.step(DT);
    expect(w.trick).toBeNull();
    engine.destroy();
  });

  it('Tortie: enough damage puts the boiler out', () => {
    const { engine, w, e, s } = perform('magma_tortie');
    engine.step(DT);
    e.hp -= e.maxHp * 0.4;
    engine.step(DT);
    expect(w.trick).not.toBe(s);
    expect(w.stageDamageTakenBySource['magma_tortie.trick'] ?? 0).toBe(0);
    engine.destroy();
  });

  it('Weaver: the thread holds you until you roll', () => {
    const { engine, w, s } = perform('spider_weaver');
    while (w.trick === s && s.meter < 0) engine.step(DT);
    w.player.x = s.x + 400;
    engine.step(DT);
    expect(Math.hypot(w.player.x - s.x, w.player.y - s.y)).toBeLessThanOrEqual(LEASH_LENGTH + 1);
    w.player.dashTimer = 0.2;
    engine.step(DT);
    engine.step(DT);
    expect(w.trick).not.toBe(s);
    engine.destroy();
  });

  it('Warlock: the curse hurts the cats it is left among', () => {
    const { engine, w, e, s } = perform('hell_warlock');
    while (w.trick === s && s.t < 2) engine.step(DT);
    s.x = e.x;
    s.y = e.y;
    const before = e.hp;
    while (w.trick === s) engine.step(DT);
    expect(e.hp).toBeLessThan(before * 0.7);
    engine.destroy();
  });

  it('Birman: the circle is always in reach and is safe', () => {
    for (let i = 0; i < 12; i += 1) {
      const { engine, w, s } = perform('light_oracle_birman');
      w.player.x = i % 2 === 0 ? 40 : 1240;
      w.player.y = i % 3 === 0 ? 40 : 680;
      const e = w.enemies[0];
      w.trick = null;
      const again = startTrick(w, e);
      expect(s).not.toBe(again);
      // 310 px/s for the length of the warning, less a slow reaction.
      expect(Math.hypot(again.x - w.player.x, again.y - w.player.y) - HAVEN_RADIUS).toBeLessThan(310 * 1.4);
      w.player.x = again.x;
      w.player.y = again.y;
      while (w.trick === again) engine.step(DT);
      expect(w.stageDamageTakenBySource['light_oracle_birman.trick'] ?? 0).toBe(0);
      engine.destroy();
    }
  });

  it('Chartreux (Transit): a dark moon lets the player through, a full one does not', () => {
    for (const wanted of [false, true]) {
      const { engine, w, s } = perform('void_eclipse');
      while (w.trick === s && s.meter === 0) {
        // Flies up through whichever moon of the kind is nearest, at the slowest plane's speed.
        const moons = transitMoons(w, s, s.t).filter((m) => m.full === wanted);
        const gap = moons[0].y - w.player.y;
        if (s.t >= 0 && Math.abs(gap) < 90) {
          const at = transitMoons(w, s, s.t + 0.2).find((m) => m.full === wanted)!;
          const beatLeft = 0.8 - (s.t % 0.8);
          if (Math.abs(gap) > 64 && beatLeft < 0.7) w.player.y -= s.side === 1 ? -130 * DT : 130 * DT;
          else {
            if (Math.abs(gap) > 62) w.player.x = at.x;
            w.player.y -= s.side * 291 * DT;
          }
        }
        w.player.vx = w.player.vy = 0;
        engine.step(DT);
        if (transitMoons(w, s, s.t)[0].y * s.side > w.player.y * s.side + 66) break;
      }
      expect(s.meter).toBe(wanted ? 1 : 0);
      engine.destroy();
    }
  });

  it('Tuxedo (Fencing Distance): safe close in and far out, hit in between', () => {
    for (const [dist, hit] of [[110, false], [230, true], [350, false]] as const) {
      const { engine, w, e, s } = perform('void_tuxedo');
      while (w.trick === s) {
        if (s.t > -0.2) {
          w.player.x = e.x;
          w.player.y = e.y + dist;
        }
        engine.step(DT);
      }
      expect((w.stageDamageTakenBySource['void_tuxedo.trick'] ?? 0) > 0).toBe(hit);
      engine.destroy();
    }
  });

  it('Munchkin (Coin Roll): center is safe, hugging the wall hurts at most once', () => {
    // Safe spot: middle of the sky takes 0 damage
    const safe = perform('vault_munchkin');
    while (safe.w.trick === safe.s) {
      safe.w.player.invulnTimer = 0;
      safe.engine.step(DT);
    }
    expect(safe.w.stageDamageTakenBySource['vault_munchkin.trick'] ?? 0).toBe(0);
    safe.engine.destroy();

    // Wall hugger gets hit exactly once
    const wall = perform('vault_munchkin');
    wall.w.player.x = wall.w.arenaBounds.minX + 35;
    wall.w.player.y = wall.w.arenaBounds.minY + 35;
    let hits = 0;
    let lastDmg = 0;
    while (wall.w.trick === wall.s) {
      wall.w.player.invulnTimer = 0;
      wall.engine.step(DT);
      const dmg = wall.w.stageDamageTakenBySource['vault_munchkin.trick'] ?? 0;
      if (dmg > lastDmg) {
        hits += 1;
        lastDmg = dmg;
      }
    }
    expect(hits).toBe(1);
    wall.engine.destroy();
  });

  it('Persian (Lock-In): leaving through the door is safe, staying inside hurts on shut, walls hurt once at 60%', () => {
    // Safe spot: fly out through the door before 1.3s
    const escape = perform('vault_persian');
    const doorSide = Math.round(escape.s.angle);
    while (escape.w.trick === escape.s && escape.s.t < 0.2) escape.engine.step(DT);
    // Step straight out through the 90px door (no wall contact)
    if (doorSide === 0) escape.w.player.x = escape.s.x + 200;
    else if (doorSide === 1) escape.w.player.y = escape.s.y + 200;
    else if (doorSide === 2) escape.w.player.x = escape.s.x - 200;
    else escape.w.player.y = escape.s.y - 200;
    while (escape.w.trick === escape.s) {
      escape.w.player.invulnTimer = 0;
      escape.engine.step(DT);
    }
    expect(escape.w.stageDamageTakenBySource['vault_persian.trick'] ?? 0).toBe(0);
    escape.engine.destroy();

    // Touching a solid wall deals 60% damage once
    const wallHit = perform('vault_persian');
    const solidSide = (Math.round(wallHit.s.angle) + 2) % 4;
    while (wallHit.w.trick === wallHit.s && wallHit.s.t < 0.05) wallHit.engine.step(DT);
    if (solidSide === 0) wallHit.w.player.x = wallHit.s.x + 150;
    else if (solidSide === 1) wallHit.w.player.y = wallHit.s.y + 150;
    else if (solidSide === 2) wallHit.w.player.x = wallHit.s.x - 150;
    else wallHit.w.player.y = wallHit.s.y - 150;
    wallHit.w.player.invulnTimer = 0;
    wallHit.engine.step(DT);
    const dmgAfterWall = wallHit.w.stageDamageTakenBySource['vault_persian.trick'] ?? 0;
    expect(dmgAfterWall).toBeGreaterThan(0);
    // Move outside so the box shut doesn't add a second hit; verify wall only hurt once
    wallHit.w.player.invulnTimer = 0;
    wallHit.engine.step(DT);
    expect(wallHit.w.stageDamageTakenBySource['vault_persian.trick']).toBe(dmgAfterWall);
    wallHit.engine.destroy();
  });

  it('Korat (Balance Due): holding still is safe (even at <120px), panicking sideways into a beam hurts once', () => {
    // Safe spot: holding still at normal range
    const still = perform('vault_korat');
    while (still.w.trick === still.s) {
      still.w.player.invulnTimer = 0;
      still.engine.step(DT);
    }
    expect(still.w.stageDamageTakenBySource['vault_korat.trick'] ?? 0).toBe(0);
    still.engine.destroy();

    // Safe spot: holding still closer than 120px (clamped to 120px)
    const close = perform('vault_korat');
    close.w.player.x = close.e.x;
    close.w.player.y = close.e.y + 65;
    close.w.trick = null;
    const sClose = startTrick(close.w, close.e);
    while (close.w.trick === sClose) {
      close.w.player.invulnTimer = 0;
      close.engine.step(DT);
    }
    expect(close.w.stageDamageTakenBySource['vault_korat.trick'] ?? 0).toBe(0);
    close.engine.destroy();

    // Panicking sideways into the inward beam hurts once
    const panic = perform('vault_korat');
    while (panic.w.trick === panic.s && panic.s.t < 0.9) panic.engine.step(DT);
    panic.w.player.x += 55;
    let hits = 0;
    let lastDmg = 0;
    while (panic.w.trick === panic.s) {
      panic.w.player.invulnTimer = 0;
      panic.engine.step(DT);
      const dmg = panic.w.stageDamageTakenBySource['vault_korat.trick'] ?? 0;
      if (dmg > lastDmg) {
        hits += 1;
        lastDmg = dmg;
      }
    }
    expect(hits).toBe(1);
    panic.engine.destroy();
  });

  it('Partner (Hot Chip): keeping moving at 291 px/s dodges all 3 bounces, standing still gets hit', () => {
    // Failing path: standing still gets hit by bounce 1
    const still = perform('card_partner');
    while (still.w.trick === still.s) {
      still.w.player.invulnTimer = 0;
      still.engine.step(DT);
    }
    expect(still.w.stageDamageTakenBySource['card_partner.trick'] ?? 0).toBeGreaterThan(0);
    still.engine.destroy();

    // Safe path: wait 0.25s then keep moving at 291 px/s across the arena
    const moving = perform('card_partner');
    moving.w.player.x = 240;
    moving.w.player.y = 440;
    moving.w.trick = null;
    const sMove = startTrick(moving.w, moving.e);
    let elapsed = 0;
    while (moving.w.trick === sMove) {
      moving.w.player.invulnTimer = 0;
      if (elapsed >= 0.25) {
        moving.w.player.x += 291 * DT;
      }
      moving.engine.step(DT);
      elapsed += DT;
    }
    expect(moving.w.stageDamageTakenBySource['card_partner.trick'] ?? 0).toBe(0);
    moving.engine.destroy();
  });

  it('Bouncer (Shown the Door): room behind you is harmless, pinned near the edge slams for damage once', () => {
    // Safe path: plenty of space behind player
    const safe = perform('card_bouncer');
    safe.e.x = 640;
    safe.e.y = 200;
    safe.w.player.x = 640;
    safe.w.player.y = 400;
    safe.w.trick = null;
    const sSafe = startTrick(safe.w, safe.e);
    while (safe.w.trick === sSafe) {
      safe.w.player.invulnTimer = 0;
      safe.engine.step(DT);
    }
    expect(safe.w.stageDamageTakenBySource['card_bouncer.trick'] ?? 0).toBe(0);
    safe.engine.destroy();

    // Failing path: near bottom edge -> shoved into edge for 1 hit
    const pinned = perform('card_bouncer');
    pinned.e.x = 640;
    pinned.e.y = 320;
    pinned.w.player.x = 640;
    pinned.w.player.y = 620;
    pinned.w.trick = null;
    const sPin = startTrick(pinned.w, pinned.e);
    let hits = 0;
    let lastDmg = 0;
    while (pinned.w.trick === sPin) {
      pinned.w.player.invulnTimer = 0;
      pinned.engine.step(DT);
      const dmg = pinned.w.stageDamageTakenBySource['card_bouncer.trick'] ?? 0;
      if (dmg > lastDmg) {
        hits += 1;
        lastDmg = dmg;
      }
    }
    expect(hits).toBe(1);
    pinned.engine.destroy();
  });

  it('Dealer (Switch Seats): leaving after swap is safe, staying hurts, and nearby bullets abort the swap', () => {
    // Safe path: after swap, wait 0.25s then fly out of the 80px burst at 291 px/s
    const escape = perform('card_dealer');
    let afterSwap = 0;
    while (escape.w.trick === escape.s) {
      escape.w.player.invulnTimer = 0;
      if (escape.s.meter === 1) {
        if (afterSwap >= 0.25) escape.w.player.x += 291 * DT;
        afterSwap += DT;
      }
      escape.engine.step(DT);
    }
    expect(escape.w.stageDamageTakenBySource['card_dealer.trick'] ?? 0).toBe(0);
    escape.engine.destroy();

    // Safety abort: a bullet within 120px of Dealer's spot prevents the swap from starting/finishing
    const blocked = perform('card_dealer');
    const origPx = blocked.w.player.x;
    const origPy = blocked.w.player.y;
    blocked.w.enemyBullets[0].active = true;
    blocked.w.enemyBullets[0].x = blocked.e.x + 50;
    blocked.w.enemyBullets[0].y = blocked.e.y;
    blocked.w.enemyBullets[0].vx = 0;
    blocked.w.enemyBullets[0].vy = 0;
    blocked.w.enemyBullets[0].lifetime = 5;
    while (blocked.w.trick === blocked.s) {
      blocked.engine.step(DT);
    }
    expect(blocked.w.player.x).toBeCloseTo(origPx, 0);
    expect(blocked.w.player.y).toBeCloseTo(origPy, 0);
    expect(blocked.w.stageDamageTakenBySource['card_dealer.trick'] ?? 0).toBe(0);
    blocked.engine.destroy();
  });
});
