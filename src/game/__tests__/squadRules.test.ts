import { describe, expect, it } from 'vitest';
import { getSquadRules } from '../ascension';
import { createInitialWorldState } from '../engineState';
import { spawnEnemy } from '../engine/enemySpawner';
import type { EngineRuntime } from '../engine/runtime';
import { SPAWN_WARNING_SEC } from '../engine/spawnDirector';
import { updateWaveSpawner } from '../engine/waveSpawner';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, buildWaveRosterForEncounter } from '../runMap/nodeEncounters';
import type { AscensionLevel, CombatEncounterConfig } from '../types';

function makeRuntime(enc: CombatEncounterConfig): EngineRuntime {
  const world = createInitialWorldState();
  world.activeEncounter = enc;
  world.biomeRegularKinds = ['tabby_scout', 'calico_bomber', 'siamese_sniper'];
  world.wave = 1;
  world.totalStageWaves = enc.totalWaves;
  return {
    world,
    running: true,
    callbacks: { onHudUpdate: () => {}, onVictoryReady: () => {}, onGameOver: () => {} },
    biome: { name: 'Test Sky' },
  } as unknown as EngineRuntime;
}

describe('Phase 3 — Squads by Altitude', () => {
  it('matches the exact Altitude ladder table for Acts 2 and 3', () => {
    const expected: Record<
      AscensionLevel,
      { earlySpawn: boolean; wardSec: number; extraLightCats: number; squadHullMult: number }
    > = {
      0: { earlySpawn: true, wardSec: 0, extraLightCats: 0, squadHullMult: 1 },
      1: { earlySpawn: true, wardSec: 0, extraLightCats: 0, squadHullMult: 1 },
      2: { earlySpawn: true, wardSec: 0, extraLightCats: 0, squadHullMult: 1 },
      3: { earlySpawn: true, wardSec: 0.8, extraLightCats: 0, squadHullMult: 1 },
      4: { earlySpawn: true, wardSec: 0.8, extraLightCats: 0, squadHullMult: 1.12 },
      5: { earlySpawn: true, wardSec: 1.0, extraLightCats: 1, squadHullMult: 1.12 },
      6: { earlySpawn: true, wardSec: 1.2, extraLightCats: 2, squadHullMult: 1.25 },
    };

    for (const act of [2, 3] as const) {
      for (const rank of [0, 1, 2, 3, 4, 5, 6] as const) {
        expect(getSquadRules(rank, act), `act ${act} rank ${rank}`).toEqual(expected[rank]);
      }
    }
  });

  it('never changes Act 1 squads', () => {
    for (const rank of [0, 1, 2, 3, 4, 5, 6] as const) {
      const rules = getSquadRules(rank, 1);
      expect(rules.earlySpawn).toBe(false);
      expect(rules.wardSec).toBe(0);
      expect(rules.extraLightCats).toBe(0);
      expect(rules.squadHullMult).toBe(rank >= 4 ? 1.12 : 1);
    }
  });

  it('keeps the longer ward when an ace gets both arrival ward and a stray shield relic', () => {
    const map = getActMap(generateRunMap(19), 3);
    const node = map.nodes.find((n) => n.type === 'skirmish')!;
    const enc = buildCombatEncounter(map, { ...node, skirmishIntel: undefined }, 5);
    const rt = makeRuntime(enc);

    // Regular cat gets the 1.0 s arrival ward at Altitude 5.
    const regular = spawnEnemy(rt, 'tabby_scout', 'top', false, false);
    expect(regular.spawnWardTimer).toBe(1.0);
    expect(regular.spawnWardMax).toBe(1.0);

    // Elite with even id gets the 4 s stray shield relic (> 1.0 s arrival ward); longer wins.
    rt.world.nextEnemyId = 2;
    const shieldedAce = spawnEnemy(rt, 'tabby_scout', 'top', true, false);
    expect(shieldedAce.strayRelic).toBe('shield');
    expect(shieldedAce.spawnWardTimer).toBe(4);
    expect(shieldedAce.spawnWardMax).toBe(4);
  });

  it('calls the next queued cat early (0.15s) when <=3 are alive/announced while keeping the 0.9s edge warning', () => {
    const map = getActMap(generateRunMap(19), 2);
    const node = map.nodes.find((n) => n.type === 'skirmish')!;
    const enc = buildCombatEncounter(map, { ...node, skirmishIntel: undefined }, 0);
    const rt = makeRuntime(enc);

    rt.world.waveSpawnQueue = [
      { kind: 'tabby_scout', delay: 0, isElite: false, isMiniboss: false },
      { kind: 'tabby_scout', delay: 0, isElite: false, isMiniboss: false },
    ];
    rt.world.waveSpawnTimer = 0.72;

    // One frame clamps waveSpawnTimer from 0.72 down to 0.15.
    updateWaveSpawner(rt, 0.016);
    expect(rt.world.waveSpawnTimer).toBeCloseTo(0.15, 2);
    expect(rt.world.spawnWarnings).toHaveLength(0);

    // After 0.16s, the queued cat is announced with the full 0.9s edge warning.
    updateWaveSpawner(rt, 0.16);
    expect(rt.world.spawnWarnings).toHaveLength(1);
    expect(rt.world.spawnWarnings[0].timer).toBe(SPAWN_WARNING_SEC);
  });

  it('adds extra light cats at Altitude 5 and 6 in Acts 2-3, except armored_escort', () => {
    const map = getActMap(generateRunMap(19), 3);
    const node = map.nodes.find((n) => n.type === 'skirmish')!;
    const countTotal = (rank: AscensionLevel, intel?: 'armored_escort') => {
      const enc = buildCombatEncounter(map, { ...node, skirmishIntel: intel }, rank);
      return buildWaveRosterForEncounter(enc, 1).reduce((sum, e) => sum + e.count, 0);
    };

    const base4 = countTotal(4);
    expect(countTotal(5)).toBe(base4 + 1);
    expect(countTotal(6)).toBe(base4 + 2);

    // armored_escort never gets extra light cats.
    const escort4 = countTotal(4, 'armored_escort');
    expect(countTotal(5, 'armored_escort')).toBe(escort4);
    expect(countTotal(6, 'armored_escort')).toBe(escort4);
  });
});
