import { describe, expect, it } from 'vitest';
import { ALL_STARTER_PLANE_IDS, getStarterPlane } from '../airframes/starterPlanes';
import { BOSS_KINDS } from '../enemies/enemyMeta';
import type { FlightLogId } from '../challenges/flightLogs';
import { startFlight, type FlightState } from '../challenges/flight';
import { recordFlight } from '../challenges/flightRecords';
import {
  CHART_PAGES,
  getBossHullMult,
  getBossPools,
  getNewcomer,
  getNyxTalk,
  getNewPages,
  getOpeningTab,
  getPageTab,
  getRouteChoices,
  getRunStrength,
  getModulePool,
  getPageStatus,
  getRelicPool,
  getSuggestion,
  hasStrength,
  isPilotUnlocked,
  isTabComplete,
  restorePage,
  STARTING_MODULES,
  STARTING_RELICS,
} from '../meta/chartPages';
import { createDefaultMetaSave, landRun } from '../meta/metaProgression';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem } from '../ordnance/moduleCatalog';
import { migrateMetaSave } from '../persistence/saveMigration';
import { getBossRelic, NORMAL_RELIC_IDS } from '../relics/relicCatalog';
import { isRelicUsable, rollRelicOffer } from '../relics/relicOffers';
import { generateRunMap } from '../runMap/mapGenerator';
import { holdsFirstMeeting, voiceForStory } from '../story/bossStoryLines';
import { getDueScene, getFlightScene, getLogbook, getPageScene, markScenePlayed } from '../story/postStory';
import type { BossKindId, MetaSaveState, RunState, StarterPlaneId } from '../types';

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
const cleared = (logId: FlightLogId): FlightState => ({ ...startFlight(logId), status: 'cleared', goldInReach: false });
const STARTERS: BossKindId[] = ['boss_zeppelin', 'boss_ignis', 'boss_nyx_void'];

describe("Buster's Chart", () => {
  it('places every module, relic, boss and pilot exactly once', () => {
    const modules = [...STARTING_MODULES, ...CHART_PAGES.flatMap((p) => p.modules ?? [])];
    expect([...modules].sort()).toEqual([...ALL_MODULE_ARCHETYPE_IDS].sort());
    // Boss relics are on no page: beating the boss is what opens them.
    const bossRelics = BOSS_KINDS.map((kind) => getBossRelic(kind).id);
    const relics = [...STARTING_RELICS, ...CHART_PAGES.flatMap((p) => p.relics ?? []), ...bossRelics];
    expect([...relics].sort()).toEqual([...NORMAL_RELIC_IDS].sort());
    const bosses = [...STARTERS, ...CHART_PAGES.flatMap((p) => p.wakes ?? [])];
    expect([...bosses].sort()).toEqual([...BOSS_KINDS].sort());
    const pilots = ['terrier', ...CHART_PAGES.flatMap((p) => p.pilot ?? [])];
    expect([...pilots].sort()).toEqual([...ALL_STARTER_PLANE_IDS].sort());
  });

  it('keeps whole sets and pilots out of the flight logs', () => {
    const logs = CHART_PAGES.filter((p) => p.flight);
    expect(logs.flatMap((p) => p.pilot ?? [])).toEqual([]);
    expect(logs.flatMap((p) => p.modules ?? []).sort()).toEqual(['burst_clock', 'on_bounce_trigger']);
  });

  it('can be finished: winning, buying and clearing flight logs restores every page', () => {
    let meta = save();
    let runs = 0;
    while (meta.restoredPages.length < CHART_PAGES.length && runs < 60) {
      const pools = getBossPools(meta);
      const bossesBeaten = ([1, 2, 3] as const).map((act) => pools[act][runs % pools[act].length]);
      // Climbs a rank with every win, as the Crew Ledger asks for wins at each of them.
      const ascension = getNewcomer(meta) ? 0 : meta.maxUnlockedAscension;
      meta = landRun(meta, run({ act: 3, bossesBeaten, ascension }), { outcome: 'won' }).nextMeta;
      runs += 1;
      for (let pick = getSuggestion(meta).pageId; pick; pick = getSuggestion(meta).pageId) {
        const next = page(pick).flight
          ? recordFlight(meta, cleared(pick as FlightLogId)).nextMeta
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
    expect(woken.postmarks).toBe(91);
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
    const poor = save({ totalRuns: 1, postmarks: 4 });
    expect(restorePage(poor, 'P02')).toBe(poor);
  });

  it('opens a few doors for players who have not won yet', () => {
    expect(getPageStatus(page('P08'), save({ totalRuns: 4 })).state).toBe('open');
    const seven = save({ totalRuns: 7 });
    expect(['P09', 'P30', 'P07'].map((id) => getPageStatus(page(id), seven).state)).toEqual(['open', 'open', 'torn']);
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

  it('passes on a wire from Nyx after three landings without her, once per part of the story', () => {
    const wire = (m: MetaSaveState) => /wire from Nyx/.test(m.lastLanding?.odileLine ?? '');
    const flyTimes = (from: MetaSaveState, n: number) => {
      const heard: boolean[] = [];
      let m = from;
      for (let i = 0; i < n; i += 1) {
        m = land(m, 'lost');
        heard.push(wire(m));
      }
      return { m, heard };
    };
    const told = save({ totalRuns: 5, totalWins: 1, playedBeats: ['S1', 'S2', 'S3'] });
    const first = flyTimes(told, 7);
    expect(first.heard).toEqual([false, false, true, false, false, false, false]);
    // The story moves on, so she has something new to say.
    const later = flyTimes({ ...first.m, playedBeats: [...first.m.playedBeats, 'S4', 'S5', 'S7'] }, 4);
    expect(later.heard).toEqual([false, false, true, false]);
    expect(getNyxTalk(later.m)).toBe('nyx_S7');
    // Meeting her settles it.
    expect(flyTimes(land(told, 'lost', ['boss_nyx_void']), 5).heard).not.toContain(true);
    // A more pressing remark goes first and the wire waits.
    const two = flyTimes({ ...told, playedBeats: ['S1', 'S2'] }, 2).m;
    const busy = land(two, 'lost', ['boss_rook']);
    expect(busy.lastLanding?.odileLine).toContain('Mr Calloway');
    expect(wire(land(busy, 'lost'))).toBe(true);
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

describe('The story to the ending', () => {
  const land = (meta: MetaSaveState, bossesBeaten: BossKindId[] = [], planeId: StarterPlaneId = 'terrier') =>
    landRun(meta, run({ bossesBeaten, planeId }), { outcome: 'lost' }).nextMeta;
  const playAll = (meta: MetaSaveState): [MetaSaveState, string[]] => {
    const seen: string[] = [];
    let next = meta;
    for (let i = 0; i < 12; i += 1) {
      const due = getDueScene(next);
      if (due) {
        seen.push(due.id);
        next = markScenePlayed(next, due);
      }
      if (!getDueScene(next)) next = land(next);
    }
    return [next, seen];
  };
  const textOf = (scene: { lines: readonly { text: string }[] }) => scene.lines.map((l) => l.text).join(' ');
  const deep = save({
    totalRuns: 12,
    totalWins: 4,
    postmarks: 200,
    playedBeats: ['S1', 'S2', 'S3'],
    bossKills: { boss_arachne: 1 },
  });

  it('plays what was waiting and then the reveal in one sitting when The Hum is restored', () => {
    let meta = land(deep, ['boss_purrdition', 'boss_rook', 'boss_vault_king']);
    meta = markScenePlayed(meta, getDueScene(meta)!);
    expect(getDueScene(meta)).toBeNull();
    meta = restorePage(meta, 'P22');
    const sitting: string[] = [];
    for (let due = getDueScene(meta); due; due = getDueScene(meta)) {
      sitting.push(due.id);
      meta = markScenePlayed(meta, due);
    }
    expect(sitting).toEqual(['S5', 'S6', 'S7']);
    expect(meta.playedBeats).toContain('letter_1');
  });

  it("keeps the letter about Rook until his story is told, and tells it differently after the reveal", () => {
    const knows = { ...deep, restoredPages: ['P22'], playedBeats: [...deep.playedBeats, 'S4', 'S6'] };
    const [meta, seen] = playAll(land(knows));
    expect(seen).toEqual(['S7']);
    expect(meta.playedBeats).toContain('letter_2');
    const late = land(meta, ['boss_rook']);
    expect(textOf(getDueScene(late)!)).toContain("I hear you know he's alive");
    expect(playAll(late)[1]).toEqual(['S5', 'letter_1']);
  });

  it('never says keeper, key or winding before S9', () => {
    const all: BossKindId[] = ['boss_purrdition', 'boss_rook', 'boss_vault_king', 'boss_maw_leviathan'];
    let meta = land({ ...deep, restoredPages: ['P22', 'P17', 'P31', 'P33', 'P08'] }, all, 'swift');
    for (let i = 0; i < 24; i += 1) {
      const due = getDueScene(meta);
      if (due) {
        expect(textOf(due), due.id).not.toMatch(/\b(keeper|key|winding|winds)\b/i);
        meta = markScenePlayed(meta, due);
      }
      meta = land(meta, [], (['swift', 'moth', 'broadhead'] as const)[i % 3]);
    }
    expect(meta.playedBeats).toContain('S8');
    expect(meta.playedBeats).not.toContain('S9');
  });

  it('runs from the last flight straight into the ending, and keeps each part in the logbook', () => {
    const ready = { ...deep, playedBeats: [...deep.playedBeats, 'S4', 'S6', 'S7', 'S8', 'S9'] };
    const { nextMeta } = recordFlight(ready, cleared('C8'));
    expect(nextMeta.playedBeats.slice(-3)).toEqual(['log_C8', 'S10', 'S11']);
    const book = getLogbook(nextMeta);
    expect(book.slice(-3).map((s) => s.id)).toEqual(['log_C8', 'S10', 'S11']);
    // "The End" closes the last scene and nothing before it, and lists only who has joined.
    expect(book.filter((s) => s.credits).map((s) => s.id)).toEqual(['S11']);
    const ending = getFlightScene('C8', ready);
    const watch = ending.credits!.watch.map((c) => c.speaker);
    expect(watch).toEqual(expect.arrayContaining(['barnaby', 'nyx_void', 'buster_hound']));
    expect(watch).not.toContain('pippa_spark');
    expect(getFlightScene('C1', ready).credits).toBeUndefined();
    // Nobody is on the roster before they have joined.
    expect(textOf(book.at(-1)!)).not.toContain('Tuesdays');
    expect(getPageStatus(page('C12'), { ...nextMeta, bossKills: { boss_maw_leviathan: 1 } }).state).toBe('open');
  });

  it('brings a pilot in when their page is bought, and opens their log', () => {
    const bought = restorePage(deep, 'P31');
    expect(isPilotUnlocked(bought, 'swift')).toBe(true);
    expect(getPageScene('P31', deep)?.beats).toEqual(['join_swift']);
    expect(getPageStatus(page('C2'), deep).state).toBe('sealed');
    expect(getPageStatus(page('C2'), bought).state).toBe('open');
  });

  it('holds Act 3 for Nyx after S7 and S8, once each', () => {
    const told = { ...deep, restoredPages: ['P22', 'P24'], playedBeats: [...deep.playedBeats, 'S4', 'S5', 'S7'] };
    expect(getBossPools(told)[3]).toEqual(['boss_nyx_void']);
    const met = land(told, ['boss_nyx_void']);
    expect(getBossPools(met)[3]).toEqual(['boss_maw_leviathan']);
    const after = { ...met, playedBeats: [...met.playedBeats, 'S8'] };
    expect(getBossPools(after)[3]).toEqual(['boss_nyx_void']);
  });

  it('lets a boss give a scene away only when that scene is next', () => {
    const tx = { id: 'x', priority: 'story' as const, lines: [] };
    const line = (beats: string[], boss: 'boss_solarius_light' | 'boss_maw_leviathan') =>
      voiceForStory(tx, boss, 'defeat_again', { playedBeats: beats, totalWins: 3, planeId: 'moth' }).lines[0]?.text;
    expect(line(['S7'], 'boss_maw_leviathan')).toContain('You will wake it');
    expect(line(['S7'], 'boss_solarius_light')).toBeUndefined();
    expect(line(['S7', 'S8'], 'boss_solarius_light')).toContain('Keeper');
    expect(line(['S7', 'S8', 'S9'], 'boss_solarius_light')).toBeUndefined();
  });
});

describe('Crew Ledger', () => {
  const bought = (rank: number, patch: Partial<MetaSaveState> = {}) =>
    save({
      highestAscensionCleared: rank,
      restoredPages: ['T1a', 'T1b', 'T2a', 'T2b', 'T3a', 'T3b', 'T4a', 'T4b', 'T5'],
      ...patch,
    });

  it('opens one tier for each Ascension rank won', () => {
    const openAt = (rank: number) =>
      CHART_PAGES.filter((p) => p.sheet === 6)
        .filter((p) => getPageStatus(p, save({ highestAscensionCleared: rank, restoredPages: ['P07'] })).state === 'open')
        .map((p) => p.id);
    expect(openAt(0)).toEqual([]);
    expect(openAt(1)).toEqual(['T2a', 'T2b']);
    expect(openAt(2)).toEqual(['T2a', 'T2b', 'T3a', 'T3b']);
    expect(openAt(3)).toEqual(['T2a', 'T2b', 'T3a', 'T3b', 'T4a', 'T4b']);
    expect(openAt(4)).toContain('T5');
  });

  it('adds up to the numbers a run starts with, and nothing when switched off', () => {
    const none = { bonusHull: 0, bonusScrip: 0, bonusReserve: 0, rerollsLeft: 0, bossRecoveryBonus: 0, safeReturnLeft: false };
    expect(getRunStrength(save())).toEqual(none);
    const all = bought(4);
    expect(getRunStrength(all)).toEqual({
      bonusHull: 10, bonusScrip: 25, bonusReserve: 1, rerollsLeft: 2, bossRecoveryBonus: 0.05, safeReturnLeft: true,
    });
    const ids = CHART_PAGES.flatMap((p) => (p.strength ? [p.strength.id] : []));
    expect(getRunStrength({ ...all, disabledUpgrades: ids })).toEqual(none);
  });

  it('lets Known Route pick a boss, but never over somebody the story is waiting for', () => {
    const beaten = { boss_arachne: 1, boss_rook: 1 };
    const pages = ['P07', 'T4b'];
    const chosen = save({ restoredPages: pages, bossKills: beaten, knownRoute: 'boss_arachne' });
    expect(getRouteChoices(chosen)).toEqual(expect.arrayContaining(['boss_zeppelin', 'boss_arachne']));
    expect(getBossPools(chosen)[1]).toEqual(['boss_arachne']);
    expect(getBossPools({ ...chosen, disabledUpgrades: ['known_route'] })[1]).toHaveLength(2);
    const waiting = { ...chosen, bossKills: {}, knownRoute: 'boss_zeppelin' as const };
    expect(getBossPools(waiting)[1]).toEqual(['boss_arachne']);
  });
});

describe('Tabs at the Post', () => {
  it('stays on the first sheet after a first win, and marks what is new', () => {
    const won = landRun(save(), run({ act: 3, bossesBeaten: ['boss_zeppelin', 'boss_ignis', 'boss_nyx_void'] }), { outcome: 'won' }).nextMeta;
    expect(getOpeningTab(won)).toBe(1);
    const newTabs = new Set(getNewPages(won).map(getPageTab));
    expect([...newTabs]).toEqual(expect.arrayContaining([1, 2]));
    const seen = { ...won, seenPages: getNewPages(won).map((p) => p.id) };
    expect(getNewPages(seen)).toEqual([]);
    expect(getOpeningTab(seen)).toBe(getPageTab(page(getSuggestion(seen).pageId!)));
  });

  it('reports a tab complete only once every page on that tab is restored', () => {
    const sheet2Ids = CHART_PAGES.filter((p) => getPageTab(p) === 2).map((p) => p.id);
    const logIds = CHART_PAGES.filter((p) => getPageTab(p) === 'logs').map((p) => p.id);
    expect(isTabComplete(2, save())).toBe(false);
    expect(isTabComplete(2, save({ restoredPages: sheet2Ids.slice(0, -1) }))).toBe(false);
    expect(isTabComplete(2, save({ restoredPages: sheet2Ids }))).toBe(true);
    expect(isTabComplete('logs', save({ restoredPages: logIds.slice(0, -1) }))).toBe(false);
    expect(isTabComplete('logs', save({ restoredPages: logIds }))).toBe(true);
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

describe('Save versions', () => {
  it('gives version 2 saves the pages that hold what their logs used to', () => {
    const old = { ...save({ restoredPages: ['P02', 'C2', 'C4'] }), version: 2, lastPlaneId: 'swift' };
    const now = migrateMetaSave(old);
    expect(now.restoredPages).toEqual(['P02', 'P31', 'C2', 'P32', 'C4']);
    expect(now).toMatchObject({ version: 3, lastPlaneId: 'swift' });
    const once = save({ restoredPages: ['C2'] });
    expect(migrateMetaSave(once).restoredPages).toEqual(['C2']);
  });

  it('resets version 1 and keeps later saves', () => {
    expect(migrateMetaSave({ version: 1, totalWins: 9, maxUnlockedAscension: 5 })).toEqual(createDefaultMetaSave());
    const mine = save({ totalRuns: 4, postmarks: 11, restoredPages: ['P02'], playedBeats: ['S1'] });
    expect(migrateMetaSave(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    expect(migrateMetaSave({ ...mine, lastPlaneId: 'moth' }).lastPlaneId).toBe('terrier');
    // Saves from before the trigger lesson: only pilots who never won a run still get it.
    const { triggerLinked: _, ...older } = mine;
    expect(migrateMetaSave({ ...older, totalWins: 0 }).triggerLinked).toBe(false);
    expect(migrateMetaSave({ ...older, totalWins: 1 }).triggerLinked).toBe(true);
  });
});
