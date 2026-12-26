import { describe, expect, it } from 'vitest';
import { ALL_STARTER_PLANE_IDS, getStarterPlane } from '../airframes/starterPlanes';
import { BOSS_KINDS } from '../enemies/enemyMeta';
import type { FlightLogId } from '../challenges/flightLogs';
import { recordFlight } from '../challenges/flightRecords';
import {
  CHART_PAGES,
  getBossHullMult,
  getBossPools,
  getModulePool,
  getPageStatus,
  getRelicPool,
  getSuggestion,
  hasStrength,
  isPilotUnlocked,
  restorePage,
  STARTING_MODULES,
  STARTING_RELICS,
} from '../meta/chartPages';
import { createDefaultMetaSave, landRun } from '../meta/metaProgression';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem } from '../ordnance/moduleCatalog';
import { migrateMetaSave } from '../persistence/saveMigration';
import { NORMAL_RELIC_IDS } from '../relics/relicCatalog';
import { isRelicUsable, rollRelicOffer } from '../relics/relicOffers';
import { generateRunMap } from '../runMap/mapGenerator';
import { holdsFirstMeeting, voiceForStory } from '../story/bossStoryLines';
import { getDueScene, getLogbook, markScenePlayed } from '../story/postStory';
import type { BossKindId, MetaSaveState, RunState } from '../types';

const save = (patch: Partial<MetaSaveState> = {}): MetaSaveState => ({
  ...createDefaultMetaSave(),
  ...patch,
});
const page = (id: string) => CHART_PAGES.find((p) => p.id === id)!;
const run = (patch: Partial<RunState> = {}): RunState => ({
  runId: 'r',
  seed: 1,
  planeId: 'terrier',
  ascension: 0,
  act: 1,
  map: generateRunMap(1),
  currentNodeId: null,
  hull: 50,
  brassScrip: 0,
  barrel: createStarterBarrel('terrier'),
  relicIds: ['lucky_aviator_scarf'],
  airframeTweaks: [],
  elitesSlain: 0,
  bossesSlain: 0,
  nodesCleared: 3,
  score: 100,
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
const STARTERS: BossKindId[] = ['boss_zeppelin', 'boss_ignis', 'boss_nyx_void'];

describe("Buster's Chart", () => {
  it('places every module, relic, boss and pilot exactly once', () => {
    const modules = [...STARTING_MODULES, ...CHART_PAGES.flatMap((p) => p.modules ?? [])];
    expect([...modules].sort()).toEqual([...ALL_MODULE_ARCHETYPE_IDS].sort());
    const relics = [...STARTING_RELICS, ...CHART_PAGES.flatMap((p) => p.relics ?? [])];
    expect([...relics].sort()).toEqual([...NORMAL_RELIC_IDS].sort());
    const bosses = [...STARTERS, ...CHART_PAGES.flatMap((p) => p.wakes ?? [])];
    expect([...bosses].sort()).toEqual([...BOSS_KINDS].sort());
    const pilots = ['terrier', ...CHART_PAGES.flatMap((p) => p.pilot ?? [])];
    expect([...pilots].sort()).toEqual([...ALL_STARTER_PLANE_IDS].sort());
  });

  it('can be finished: winning, buying and clearing flight logs restores every page', () => {
    let meta = save();
    let runs = 0;
    while (meta.restoredPages.length < CHART_PAGES.length && runs < 60) {
      const pools = getBossPools(meta);
      const bossesBeaten = ([1, 2, 3] as const).map((act) => pools[act][runs % pools[act].length]);
      meta = landRun(meta, run({ act: 3, bossesBeaten }), { outcome: 'won' }).nextMeta;
      runs += 1;
      for (let pick = getSuggestion(meta).pageId; pick; pick = getSuggestion(meta).pageId) {
        const next = page(pick).flight
          ? recordFlight(meta, { logId: pick as FlightLogId, status: 'cleared', goldInReach: false }).nextMeta
          : restorePage(meta, pick);
        if (next === meta) break;
        meta = next;
      }
      const due = getDueScene(meta);
      if (due) meta = markScenePlayed(meta, due);
    }
    expect(meta.restoredPages).toHaveLength(CHART_PAGES.length);
    expect(getModulePool(meta, 'terrier')).toHaveLength(ALL_MODULE_ARCHETYPE_IDS.length);
    expect(getRelicPool(meta)).toHaveLength(NORMAL_RELIC_IDS.length);
  });

  it('starts with one pilot, a small pool and three fixed bosses', () => {
    const meta = save();
    expect(ALL_STARTER_PLANE_IDS.filter((id) => isPilotUnlocked(meta, id))).toEqual(['terrier']);
    expect(getBossPools(meta)).toEqual({ 1: ['boss_zeppelin'], 2: ['boss_ignis'], 3: ['boss_nyx_void'] });
    for (const id of ALL_STARTER_PLANE_IDS) {
      expect(getModulePool(meta, id)).toEqual(expect.arrayContaining([...getStarterPlane(id).startingModules]));
    }
    for (let seed = 1; seed < 20; seed += 1) {
      const kinds = generateRunMap(seed, getBossPools(meta)).acts.map((a) => a.bossKind);
      expect(kinds).toEqual(STARTERS);
    }
  });

  it('gives a newcomer its act until it is beaten, one at a time', () => {
    const before = save({ totalRuns: 3, totalWins: 1, postmarks: 100 });
    const woken = restorePage(before, 'P07');
    expect(woken.postmarks).toBe(90);
    expect(getBossPools(woken)[1]).toEqual(['boss_arachne']);
    expect(getPageStatus(page('P20'), woken)).toMatchObject({ state: 'sealed', affordable: false });
    expect(restorePage(woken, 'P20')).toBe(woken);
    const beaten = { ...woken, bossKills: { boss_arachne: 1 } };
    expect(getBossPools(beaten)[1]).toEqual(['boss_zeppelin', 'boss_arachne']);
    expect(getPageStatus(page('P20'), beaten).affordable).toBe(true);
  });

  it('refuses pages that are torn, sealed, bought or too dear', () => {
    const rich = save({ totalRuns: 1, postmarks: 100 });
    expect(getPageStatus(page('P07'), rich).state).toBe('torn');
    expect(getPageStatus(page('P08'), rich).state).toBe('sealed');
    expect(restorePage(rich, 'P08')).toBe(rich);
    const once = restorePage(rich, 'P02');
    expect(restorePage(once, 'P02')).toBe(once);
    const poor = save({ totalRuns: 1, postmarks: 5 });
    expect(restorePage(poor, 'P02')).toBe(poor);
  });

  it('opens a few doors for players who have not won yet', () => {
    expect(getPageStatus(page('P08'), save({ totalRuns: 4 })).state).toBe('open');
    const seven = save({ totalRuns: 7 });
    expect(['P09', 'C1', 'P07'].map((id) => getPageStatus(page(id), seven).state)).toEqual(['open', 'open', 'torn']);
  });

  it('eases a boss the player keeps losing to, and stops once it is beaten', () => {
    const ignis = (n: number) => getBossHullMult(save({ bossLosses: { boss_ignis: n } }), 'boss_ignis', 2);
    expect([0, 1, 2, 3, 4].map(ignis)).toEqual([1, 1, 0.85, 0.85, 0.7]);
    const nyx = (n: number) => getBossHullMult(save({ bossLosses: { boss_nyx_void: n } }), 'boss_nyx_void', 3);
    expect([0, 1, 2].map(nyx)).toEqual([1, 0.85, 0.7]);
    const beaten = save({ bossLosses: { boss_ignis: 9 }, bossKills: { boss_ignis: 1 } });
    expect(getBossHullMult(beaten, 'boss_ignis', 2)).toBe(1);
  });

  it('lets strength be switched off', () => {
    const meta = save({ restoredPages: ['T1a'] });
    expect(hasStrength(meta, 'spare_plating')).toBe(true);
    expect(hasStrength({ ...meta, disabledUpgrades: ['spare_plating'] }, 'spare_plating')).toBe(false);
  });
});

describe('Postmarks', () => {
  it('pays for a first win and then less for a repeat', () => {
    const won = run({ act: 3, elitesSlain: 5, bossesBeaten: STARTERS });
    const first = landRun(save(), won, { outcome: 'won' });
    expect(first.nextMeta.postmarks).toBe(2 + (3 + 4 + 5) + 15 + 3);
    expect(first.nextMeta.maxUnlockedAscension).toBe(1);
    const again = landRun(first.nextMeta, { ...won, ascension: 1 }, { outcome: 'won' });
    expect(again.nextMeta.lastLanding?.total).toBe(2 + 12 + 3 + 2);
  });

  it('counts a loss to a boss and pays nothing for a run with no fight won', () => {
    const lost = landRun(save(), run({ nodesCleared: 0 }), { outcome: 'lost', lostTo: 'boss_zeppelin' }).nextMeta;
    expect(lost).toMatchObject({ postmarks: 0, totalRuns: 1, lossStreak: 1, bossLosses: { boss_zeppelin: 1 } });
    const before = save();
    expect(landRun(before, run({ nodesCleared: 0 }), { outcome: 'quit' }).nextMeta).toBe(before);
    expect(landRun(before, run(), { outcome: 'quit' }).nextMeta).toMatchObject({ postmarks: 2, totalRuns: 1, lossStreak: 0 });
  });
});

describe('Scenes at the Post', () => {
  const land = (meta: MetaSaveState, outcome: 'won' | 'lost', bossesBeaten: BossKindId[] = []) =>
    landRun(meta, run({ bossesBeaten }), { outcome }).nextMeta;

  it('plays one scene per landing, in story order', () => {
    let meta = land(save(), 'lost');
    expect(getDueScene(meta)?.beats).toEqual(['S1']);
    meta = markScenePlayed(meta, getDueScene(meta)!);
    expect(getDueScene(meta)).toBeNull();

    meta = land(meta, 'won', ['boss_rook', 'boss_arachne']);
    const order: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      const scene = getDueScene(meta);
      if (scene) {
        order.push(scene.id);
        meta = markScenePlayed(meta, scene);
      }
      meta = land(meta, 'lost');
    }
    expect(order).toEqual(['S2', 'S3', 'S5']);
    expect(getLogbook(meta).map((s) => s.id)).toEqual(['S1', 'S2', 'S3', 'S5']);
  });

  it('merges the two openings when the first run is a win', () => {
    let meta = land(save(), 'won', STARTERS);
    const scene = getDueScene(meta)!;
    expect(scene.beats).toEqual(['S1', 'S2']);
    meta = markScenePlayed(meta, scene);
    meta = land(meta, 'won');
    expect(getLogbook(meta)).toHaveLength(1);
  });

  it('keeps Rook waiting for Arachne and says so', () => {
    const meta = land(save({ totalRuns: 3, totalWins: 1, playedBeats: ['S1', 'S2'] }), 'lost', ['boss_rook']);
    expect(getDueScene(meta)).toBeNull();
    expect(meta.lastLanding?.odileLine).toContain('Mr Calloway is at the door');
  });

  it('reminds a player who has been away for a week', () => {
    const now = 1_800_000_000_000;
    const away = save({ totalRuns: 2, playedBeats: ['S1'], lastLandingAt: now - 8 * 86_400_000 });
    expect(landRun(away, run(), { outcome: 'lost' }, now).nextMeta.lastLanding?.odileLine).toMatch(/^There you are/);
  });

  it("gives nothing away before its time, and always plays Nyx's first parting shot", () => {
    const story = { playedBeats: ['S1'], totalWins: 0, planeId: 'terrier' as const };
    expect(holdsFirstMeeting('boss_vault_king', story)).toBe(true);
    expect(holdsFirstMeeting('boss_vault_king', { ...story, playedBeats: ['S1', 'S2', 'S3'] })).toBe(false);
    const tx = { id: 'x', priority: 'story' as const, lines: [] };
    expect(voiceForStory(tx, 'boss_nyx_void', 'defeat', story).lines[0].text).toContain('why he never came home');
    let meta = land(save(), 'won', STARTERS);
    for (let i = 0; i < 6; i += 1) {
      for (const line of getDueScene(meta)?.lines ?? []) {
        expect(line.text).not.toMatch(/\b(keeper|key|winding)\b/i);
      }
      const due = getDueScene(meta);
      if (due) meta = markScenePlayed(meta, due);
      meta = land(meta, 'won', ['boss_arachne', 'boss_rook']);
    }
  });
});

describe('Relic offers', () => {
  it('only offers a relic the run can use', () => {
    const barrel = createStarterBarrel('terrier');
    expect(isRelicUsable('static_siphon', barrel, [])).toBe(false);
    expect(isRelicUsable('shrapnel_fuse', barrel, [])).toBe(false);
    expect(isRelicUsable('hairpin_capacitor', barrel, [])).toBe(true);
    // Twin Barrel sits before Rivet Bolt, so backwards it does nothing.
    expect(isRelicUsable('palindrome_feed', barrel, [])).toBe(false);
    const wired = { ...barrel, slots: [createModuleItem('arc_spark'), createModuleItem('arc_spark'), null, null] };
    expect(isRelicUsable('static_siphon', wired, [])).toBe(true);
    expect(isRelicUsable('palindrome_feed', wired, [])).toBe(true);
    expect(rollRelicOffer({ ownedRelicIds: [], barrel, pool: ['static_siphon'] })).toBeNull();
    expect(rollRelicOffer({ ownedRelicIds: [], barrel, pool: ['golden_compass'] })?.id).toBe('golden_compass');
  });
});

describe('Save version 2', () => {
  it('resets version 1 and keeps version 2', () => {
    expect(migrateMetaSave({ version: 1, totalWins: 9, maxUnlockedAscension: 5 })).toEqual(createDefaultMetaSave());
    const mine = save({ totalRuns: 4, postmarks: 11, restoredPages: ['P02'], playedBeats: ['S1'] });
    expect(migrateMetaSave(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    expect(migrateMetaSave({ ...mine, lastPlaneId: 'moth' }).lastPlaneId).toBe('terrier');
  });
});
