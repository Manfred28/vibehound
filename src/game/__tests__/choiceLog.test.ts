import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createModuleItem, upgradeModuleItem } from '../ordnance/moduleCatalog';
import { describeRunStep } from '../persistence/choiceLog';
import { recordEncounterTelemetry } from '../persistence/telemetryLog';
import { sampleWithoutRepeats } from '../random';
import { moveTuneUp, NO_HANGAR_VISIT, tradeInModule } from '../runMap/hangar';
import { createSeededRng, generateRunMap } from '../runMap/mapGenerator';
import type { FieldTuneUp, NodeRewardState, RunState, RunStats } from '../types';
import {
  ALL_FIELD_TUNE_UPS,
  rollFieldTuneUpChoices,
  SLOT_ENCHANTMENTS,
} from '../upgrades/fieldTuneUps';

const CLAMP: FieldTuneUp = { kind: 'slot_enchant', ...SLOT_ENCHANTMENTS.twin_pin_clamp };

const makeRun = (patch: Partial<RunState> = {}): RunState => ({
  runId: 'run_1',
  seed: 1,
  planeId: 'terrier',
  ascension: 0,
  act: 1,
  map: generateRunMap(1),
  currentNodeId: null,
  hull: 80,
  brassScrip: 30,
  barrel: createStarterBarrel('terrier'),
  relicIds: ['lucky_aviator_scarf'],
  airframeTweaks: [],
  elitesSlain: 0,
  bossesSlain: 0,
  nodesCleared: 0,
  score: 0,
  totalKills: 0,
  pendingReward: null,
  activeBazaar: null,
  activeHangarNodeId: null,
  hangarStations: [],
  hangarTuneUpChoices: [],
  hangarTradeOrder: [],
  status: 'active',
  modulePool: [],
  relicPool: [],
  bonusHull: 0,
  rerollsLeft: 0,
  bossesBeaten: [],
  ...patch,
});

const makeReward = (patch: Partial<NodeRewardState> = {}): NodeRewardState => ({
  nodeId: 'a1_r0_c0',
  nodeType: 'skirmish',
  scripEarned: 0,
  skipScripBonus: 25,
  moduleChoices: [],
  modulePicked: true,
  relicChoice: null,
  relicClaimed: true,
  tuneUpChoices: [],
  tuneUpPicked: true,
  retrofitChoices: [],
  retrofitPicked: true,
  slotsGranted: 0,
  hullRecovered: 0,
  ...patch,
});

const withClamp = (run: RunState, slot: number): RunState['barrel'] => ({
  ...run.barrel,
  enchantments: { ...run.barrel.enchantments, [slot]: { ...SLOT_ENCHANTMENTS.twin_pin_clamp } },
});

describe('Tune-up offers', () => {
  it('offers every tune-up equally often', () => {
    const rng = createSeededRng(7);
    const seen: Record<string, number> = {};
    const rolls = 20000;
    for (let i = 0; i < rolls; i += 1) {
      const offer = rollFieldTuneUpChoices(3, [], rng);
      expect(new Set(offer.map((t) => t.id)).size).toBe(3);
      for (const t of offer) seen[t.id] = (seen[t.id] ?? 0) + 1;
    }
    for (const t of ALL_FIELD_TUNE_UPS) expect(seen[t.id] / rolls).toBeCloseTo(0.3, 1);
    expect(Math.max(...Object.values(seen)) - Math.min(...Object.values(seen))).toBeLessThan(
      rolls * 0.03
    );
  });

  it('never returns more items than there are', () => {
    expect(sampleWithoutRepeats([1, 2], 5).sort()).toEqual([1, 2]);
  });
});

describe('Run choice log', () => {
  const hangar = makeRun({
    activeHangarNodeId: 'a1_r3_c0',
    hangarStations: ['forge', 'tune_up'],
    hangarTuneUpChoices: [CLAMP],
  });
  const left = { activeHangarNodeId: null, ...NO_HANGAR_VISIT };

  it('tells the four ways to leave a hangar apart', () => {
    const slots = hangar.barrel.slots.map((m) =>
      m?.archetypeId === 'rivet_bolt' ? upgradeModuleItem(m) : m
    );
    const takenAfter = (patch: Partial<RunState>) =>
      describeRunStep(hangar, { ...hangar, ...left, ...patch })[0].taken;
    expect(takenAfter({ barrel: withClamp(hangar, 1) })).toEqual(['twin_pin_clamp']);
    expect(takenAfter({ barrel: { ...hangar.barrel, slots }, hull: 95 })).toEqual([
      'forge:rivet_bolt',
    ]);
    expect(takenAfter({ hull: 100 })).toEqual(['repair']);
    expect(takenAfter({})).toEqual([]);
  });

  it('records the chamber and the tune-up it replaced, even the same one again', () => {
    const prev = { ...hangar, barrel: withClamp(hangar, 1) };
    const [choice] = describeRunStep(prev, { ...prev, ...left, barrel: withClamp(prev, 1) });
    expect(choice).toMatchObject({
      kind: 'hangar',
      offered: ['repair', 'forge', 'twin_pin_clamp'],
      taken: ['twin_pin_clamp'],
      slot: 1,
      replaced: 'twin_pin_clamp',
    });
  });

  it('records a moved tune-up and a traded module', () => {
    const prev: RunState = {
      ...hangar,
      barrel: withClamp(hangar, 1),
      hangarStations: ['trade_in', 'move_tune_up'],
      hangarTuneUpChoices: [],
      hangarTradeOrder: ['flak_canister', 'rivet_bolt'],
    };
    const [moved] = describeRunStep(prev, {
      ...prev,
      ...left,
      barrel: moveTuneUp(prev.barrel, 1, 3),
    });
    expect(moved).toMatchObject({
      offered: ['repair', 'trade_in', 'move_tune_up'],
      taken: ['move:twin_pin_clamp'],
      movedFrom: 1,
      slot: 3,
    });

    const index = prev.barrel.slots.findIndex((m) => m?.kind === 'projectile');
    const old = prev.barrel.slots[index]?.archetypeId;
    const [traded] = describeRunStep(prev, {
      ...prev,
      ...left,
      barrel: tradeInModule(prev.barrel, 'slot', index, 'flak_canister'),
    });
    expect(traded).toMatchObject({
      taken: [`trade:${old}>flak_canister`],
      tradeOffers: ['flak_canister'],
    });
  });

  it('records drafted, fused and skipped modules', () => {
    const flak = createModuleItem('flak_canister');
    const rivet = createModuleItem('rivet_bolt');
    const prev = makeRun({
      pendingReward: makeReward({ moduleChoices: [flak, rivet], modulePicked: false }),
    });
    const pendingReward = { ...prev.pendingReward!, modulePicked: true };
    const pick = (barrel: RunState['barrel']) =>
      describeRunStep(prev, { ...prev, barrel, pendingReward });
    expect(pick({ ...prev.barrel, reserve: [flak] })).toMatchObject([
      { kind: 'module', offered: ['flak_canister', 'rivet_bolt'], taken: ['flak_canister'] },
    ]);
    const slots = prev.barrel.slots.map((m) =>
      m?.archetypeId === 'rivet_bolt' ? upgradeModuleItem(m) : m
    );
    expect(pick({ ...prev.barrel, slots })[0].taken).toEqual(['rivet_bolt+']);
    expect(pick(prev.barrel)[0].taken).toEqual([]);
  });

  it('records routes, run ends and nothing for barrel edits', () => {
    const run = makeRun();
    const [route] = describeRunStep(run, { ...run, currentNodeId: 'a1_r0_c1' });
    expect(route).toMatchObject({
      kind: 'route',
      offered: ['skirmish', 'skirmish', 'skirmish'],
      taken: ['skirmish'],
    });
    expect(describeRunStep(run, { ...run, status: 'defeat' })[0].taken).toEqual(['defeat']);
    expect(describeRunStep(run, null)[0].taken).toEqual(['quit']);
    const slots = [...run.barrel.slots].reverse();
    expect(describeRunStep(run, { ...run, barrel: { ...run.barrel, slots } })).toEqual([]);
  });
});

describe('Fight log', () => {
  it('records the tune-ups, scrip and DPS the player went in with', () => {
    const run = makeRun();
    const stats = { nodeId: 'a1_r4_c0', nodeType: 'boss', act: 1, outcome: 'clear' } as RunStats;
    const plain = recordEncounterTelemetry(run, stats)!;
    const tuned = recordEncounterTelemetry({ ...run, barrel: withClamp(run, 1) }, stats)!;
    expect(tuned.slotTuneUps).toEqual({ 1: 'twin_pin_clamp' });
    expect(tuned.scripBank).toBe(30);
    expect(tuned.hullBefore).toBe(80);
    expect(tuned.bossKind).toBe(run.map.acts[0].bossKind);
    expect(tuned.estimatedDps!).toBeGreaterThan(plain.estimatedDps!);
  });
});
