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

  const staysPut = kinds.filter((k) => !['spider_weaver', 'spider_skitter', 'eldritch_mawcat', 'void_maine_coon'].includes(k));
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
});
