import { describe, expect, it, vi } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { STRAYS, TOO_HARD_STRAYS } from '../ascension';
import { compileBarrelPlan } from '../chainCompiler';
import { getCanonicalEnemyHp } from '../enemies/scaling';
import { WinghoundEngine } from '../engine';
import { FINAL_VERSES } from '../engine/finalVerse';
import { damagePlayer, SAFE_RETURN_HULL } from '../engine/playerDamage';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ACT_BOSS_POOLS, generateRunMap, getActMap, getAllRegularKinds, getKnownCats } from '../runMap/mapGenerator';
import { bringsOwnCats, buildCombatEncounter, buildWaveRosterForEncounter, getRegularKinds } from '../runMap/nodeEncounters';
import type { AscensionLevel, BossKindId, RunNodeType, RunStats } from '../types';

installHeadlessBrowserGlobals();

function start(type: RunNodeType, act: 1 | 2 | 3, rank: AscensionLevel, opts: { boss?: BossKindId; safeReturn?: boolean } = {}) {
  const map = generateRunMap(3, opts.boss ? { [act]: [opts.boss] } : {}, rank);
  const actMap = getActMap(map, act);
  const node = actMap.nodes.find((n) => n.type === type)!;
  const ended: RunStats[] = [];
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: (s) => ended.push(s),
    onGameOver: (s) => ended.push(s),
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, rank),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: defense,
    relicIds: [],
    safeReturn: opts.safeReturn,
  });
  return { engine, ended };
}

describe('Boss packs', () => {
  const fights = (boss: BossKindId, act: 1 | 2 | 3, rank: AscensionLevel) => {
    const map = getActMap(generateRunMap(3, { [act]: [boss] }, rank), act);
    return map.nodes
      .filter((n) => ['skirmish', 'elite', 'sky_event'].includes(n.type))
      .map((n) => buildCombatEncounter(map, n, rank));
  };

  it('a boss with their own cats fills every fight of the act with them, and leaves no wave empty', () => {
    for (const act of [1, 2, 3] as const) {
      for (const boss of ACT_BOSS_POOLS[act].map((b) => b.kind).filter(bringsOwnCats)) {
        for (const enc of fights(boss, act, 0)) {
          const own = getRegularKinds(enc);
          for (let wave = 1; wave <= enc.totalWaves; wave += 1) {
            const roster = buildWaveRosterForEncounter(enc, wave);
            expect(roster.every((r) => own.includes(r.kind) && r.count > 0)).toBe(true);
          }
        }
      }
    }
  });

  it('of the bosses of a new chart, only Nyx brings her own cats', () => {
    expect(bringsOwnCats('boss_zeppelin')).toBe(false);
    expect(bringsOwnCats('boss_ignis')).toBe(false);
    expect(bringsOwnCats('boss_nyx_void')).toBe(true);
  });

  it('a stray is never one of the pack', () => {
    for (const act of [1, 2, 3] as const) {
      for (const { kind } of ACT_BOSS_POOLS[act]) {
        for (const enc of fights(kind, act, 1)) {
          if (enc.skyEventModifier === 'rival_ace_duel') continue;
          const stray = buildWaveRosterForEncounter(enc, 1).at(-1)!.kind;
          expect(STRAYS[act]).toContain(stray);
          expect(getRegularKinds(enc)).not.toContain(stray);
        }
      }
    }
  });

  it('every regular cat has been judged as a stray for every act (docs/ENEMY_RULES.md, rule 8)', () => {
    const usual = { 1: 'boss_zeppelin', 2: 'boss_ignis', 3: 'boss_nyx_void' } as const;
    for (const act of [1, 2, 3] as const) {
      const judged = [...getRegularKinds({ act, actBossKind: usual[act] }), ...STRAYS[act], ...TOO_HARD_STRAYS[act]];
      expect([...judged].sort()).toEqual([...getAllRegularKinds()].sort());
    }
  });
});

describe('Ascension ranks', () => {
  it('1: a stray joins every squad, and no boss', () => {
    const act = getActMap(generateRunMap(3), 2);
    const waves = (rank: AscensionLevel, type: RunNodeType) =>
      buildWaveRosterForEncounter(buildCombatEncounter(act, act.nodes.find((n) => n.type === type)!, rank), 1);
    const { strayKind } = act.nodes.find((n) => n.type === 'skirmish')!;
    expect(waves(1, 'skirmish')).toEqual([...waves(0, 'skirmish'), { kind: strayKind, count: 1 }]);
    expect(waves(5, 'boss')).toEqual(waves(0, 'boss'));
  });

  it('1: each fight keeps its stray in every wave and on every retry, and every stray of the pool turns up', () => {
    const met = { 1: new Set<string>(), 2: new Set<string>(), 3: new Set<string>() };
    for (let seed = 1; seed < 40; seed += 1) {
      const map = generateRunMap(seed, {}, 1);
      expect(generateRunMap(seed, {}, 1)).toEqual(map);
      for (const act of map.acts) {
        for (const node of act.nodes.filter((n) => n.type === 'skirmish' || n.type === 'elite')) {
          const enc = buildCombatEncounter(act, node, 1);
          const strays = [1, 2, 3].map((wave) => buildWaveRosterForEncounter(enc, wave).at(-1)!.kind);
          expect(new Set(strays)).toEqual(new Set([node.strayKind]));
          met[act.act].add(strays[0]);
        }
      }
    }
    for (const act of [1, 2, 3] as const) expect([...met[act]].sort()).toEqual([...STRAYS[act]].sort());
  });

  const starters: BossKindId[] = ['boss_zeppelin', 'boss_ignis', 'boss_nyx_void'];

  it.each([
    ['every boss beaten', undefined],
    ['only the starting bosses beaten', starters],
    ['too few beaten for every fight', ['boss_zeppelin'] as BossKindId[]],
  ])('1: no route meets the same stray twice in a row (%s)', (_, beaten) => {
    for (const rank of [1, 4] as const) {
      for (let seed = 1; seed < 150; seed += 1) {
        for (const act of generateRunMap(seed, {}, rank, beaten).acts) {
          const walk = (id: string, last?: string) => {
            const node = act.nodes.find((n) => n.id === id)!;
            if (last) expect(node.strayKind).not.toBe(last);
            // Hangars and duels never have one, so the fight before them still counts.
            const skips = node.type === 'hangar' || node.skyEventModifier === 'rival_ace_duel';
            for (const next of node.nextIds) walk(next, skips ? last : node.strayKind);
          };
          for (const node of act.nodes.filter((n) => n.row === 0)) walk(node.id);
        }
      }
    }
  });

  it('1: only cats of beaten bosses stray in', () => {
    const strays = (beaten: BossKindId[]) => {
      const seen = new Set<string>();
      for (let seed = 1; seed < 40; seed += 1) {
        for (const act of generateRunMap(seed, {}, 1, beaten).acts) {
          for (const node of act.nodes) if (node.strayKind) seen.add(node.strayKind);
        }
      }
      return seen;
    };
    const early = strays(starters);
    for (const kind of early) expect(getKnownCats(starters)).toContain(kind);
    expect([...early].some((kind) => /spider|hell|eldritch/.test(kind))).toBe(false);
    expect(strays([...starters, 'boss_arachne'])).toContain('spider_skitter');
    // Nobody beaten yet: nobody strays in, and the squads fly as usual.
    expect(strays([]).size).toBe(0);
    const act = getActMap(generateRunMap(3, {}, 1, []), 1);
    const [first] = act.nodes;
    expect(buildWaveRosterForEncounter(buildCombatEncounter(act, first, 1), 1)).toEqual(
      buildWaveRosterForEncounter(buildCombatEncounter(act, first, 0), 1)
    );
  });

  it('2: every ace carries a relic, and a burst one goes off when it falls', () => {
    const { engine } = start('elite', 1, 2);
    const w = engine.world;
    const aces = new Set<string>();
    for (let i = 0; i < 60 * 40 && aces.size < 2; i += 1) {
      w.player.invulnTimer = 1;
      engine.step(1 / 60);
      for (const e of w.enemies.filter((x) => x.isElite || x.isMiniboss)) aces.add(e.strayRelic!);
      if (i % 120 === 0) w.enemies.forEach((e) => (e.hp = Math.min(e.hp, 1)));
    }
    expect([...aces].every((r) => r === 'shield' || r === 'burst')).toBe(true);
    expect(aces.size).toBeGreaterThan(0);
    engine.destroy();
  });

  it('3 and 4: weather and shut hangars change stops but never the routes', () => {
    for (let seed = 1; seed < 60; seed += 1) {
      const plain = generateRunMap(seed);
      const hard = generateRunMap(seed, {}, 4);
      plain.acts.forEach((act, i) => {
        const now = hard.acts[i];
        expect(now.nodes.map((n) => n.nextIds)).toEqual(act.nodes.map((n) => n.nextIds));
        expect(now.nodes.filter((n) => n.type === 'skirmish' && n.skyEventModifier)).toHaveLength(1);
        const hangars = (nodes: typeof act.nodes) => nodes.filter((n) => n.type === 'hangar').length;
        expect(hangars(now.nodes)).toBe(Math.max(1, hangars(act.nodes) - 1));
      });
    }
  });

  it('4: every enemy has 12% more hull, bosses too', () => {
    for (const type of ['skirmish', 'boss'] as const) {
      for (const [rank, mult] of [[3, 1], [4, 1.12]] as const) {
        const { engine } = start(type, 1, rank, { boss: 'boss_zeppelin' });
        for (let i = 0; i < 60 * 8 && engine.world.enemies.length === 0; i += 1) engine.step(1 / 60);
        const e = engine.world.enemies[0];
        expect(e.maxHp).toBe(Math.round(getCanonicalEnemyHp(e.kind, 1, e.isElite, e.isMiniboss) * mult));
        engine.destroy();
      }
    }
  });

  const bosses = ([1, 2, 3] as const).flatMap((act) => ACT_BOSS_POOLS[act].map((b) => [b.kind, act] as const));
  it.each(bosses)('5: %s plays its final verse, only at rank 5 and only in its last phase', (boss, act) => {
    for (const rank of [4, 5] as const) {
      const { engine } = start('boss', act, rank, { boss });
      const w = engine.world;
      const play = vi.spyOn(FINAL_VERSES[boss], 'play');
      const fly = (sec: number, share: number) => {
        for (let i = 0; i < sec * 60; i += 1) {
          w.player.invulnTimer = 1;
          for (const e of w.enemies) if (e.kind === boss) e.hp = e.maxHp * share;
          engine.step(1 / 60);
        }
      };
      fly(12, 0.9);
      expect(play).not.toHaveBeenCalled();
      fly(35, 0.2);
      if (rank === 5) expect(play.mock.calls.length).toBeGreaterThanOrEqual(FINAL_VERSES[boss].beats);
      else expect(play).not.toHaveBeenCalled();
      play.mockRestore();
      engine.destroy();
    }
  });
});

describe('Safe Return', () => {
  it('survives one killing blow and reports it, and does not survive the next', () => {
    const { engine, ended } = start('skirmish', 1, 0, { safeReturn: true });
    const w = engine.world;
    const hit = () => {
      w.player.invulnTimer = 0;
      damagePlayer((engine as unknown as { rt: Parameters<typeof damagePlayer>[0] }).rt, 999);
    };
    hit();
    expect(w.player.hp).toBe(SAFE_RETURN_HULL);
    expect(engine.getRunStats().safeReturnUsed).toBe(true);
    expect(ended).toHaveLength(0);
    hit();
    expect(ended[0]?.outcome).toBe('death');
    engine.destroy();
  });
});
