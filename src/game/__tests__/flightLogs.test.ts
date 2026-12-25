import { afterEach, describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import {
  chooseOffer,
  compileFlightPlan,
  finishFight,
  getFight,
  getTakeOffProblem,
  placeBet,
  SECOND_CLASS_HULL,
  sortModule,
  startFlight,
  takeOff,
  type FlightState,
} from '../challenges/flight';
import { FLIGHT_LOGS, type FlightLogId, type SortingRule } from '../challenges/flightLogs';
import {
  getFlightRecord,
  isFlightOpen,
  offersSecondClass,
  recordFlight,
} from '../challenges/flightRecords';
import { checkSorting } from '../challenges/sorting';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { getBossPace, getCloudEdge } from '../engine/flightSky';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import { updateEnemyBullets } from '../engine/hazardsSystem';
import { spawnEnemyBullet } from '../engineState';
import { CHART_PAGES, getPageStatus, getRelicPool, restorePage } from '../meta/chartPages';
import { createDefaultMetaSave } from '../meta/metaProgression';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { migrateMetaSave } from '../persistence/saveMigration';
import { rollEliteRelics } from '../relics/relicOffers';
import { createSeededRng } from '../runMap/mapGenerator';
import { getLogbook } from '../story/postStory';
import type { BarrelState, MetaSaveState, ModuleArchetypeId, RunStats } from '../types';

const IDS = Object.keys(FLIGHT_LOGS) as FlightLogId[];
const save = (patch: Partial<MetaSaveState> = {}): MetaSaveState => ({ ...createDefaultMetaSave(), ...patch });
const won = (remainingHull: number, patch: Partial<RunStats> = {}) =>
  ({ outcome: 'clear', remainingHull, ...patch }) as RunStats;
const LOST = { outcome: 'death', remainingHull: 0 } as RunStats;

function launch(state: FlightState) {
  const next = takeOff(state);
  if (!next) throw new Error('did not take off');
  return next;
}

const barrel = (...ids: (ModuleArchetypeId | null)[]): BarrelState => ({
  slotCount: 6,
  slots: ids.map((id) => (id ? createModuleItem(id) : null)),
  enchantments: {},
  reserveCapacity: 8,
  reserve: [],
  retrofits: [],
});

describe('Flight log records', () => {
  it('has one chart page per log, and it cannot be bought', () => {
    const pages = CHART_PAGES.filter((p) => p.flight);
    expect(pages.map((p) => p.id).sort()).toEqual([...IDS].sort());
    const rich = save({
      totalRuns: 9,
      totalWins: 2,
      postmarks: 500,
      playedBeats: ['S5', 'S9', 'S11'],
      restoredPages: ['P08', 'C2'],
      bossKills: { boss_arachne: 1, boss_purrdition: 1, boss_vault_king: 1, boss_maw_leviathan: 1 },
    });
    for (const p of pages) {
      expect(isFlightOpen(rich, p.id as FlightLogId)).toBe(true);
      expect(restorePage(rich, p.id)).toBe(rich);
    }
    expect(isFlightOpen(save({ totalRuns: 1 }), 'C10')).toBe(false);
    expect(isFlightOpen(save({ totalRuns: 9, totalWins: 2 }), 'C7')).toBe(false);
  });

  it('opens the page, pays once for the clear and once for gold', () => {
    const start = save({ totalRuns: 2 });
    const plain = recordFlight(start, { logId: 'C10', status: 'cleared', goldInReach: false });
    expect(plain.reward).toEqual({ opensPage: true, firstClear: true, gold: false, postmarks: 4 });
    expect(getPageStatus(CHART_PAGES.find((p) => p.id === 'C10')!, plain.nextMeta).state).toBe('restored');
    expect(getRelicPool(plain.nextMeta)).toContain('palindrome_feed');
    expect(getLogbook(plain.nextMeta).map((s) => s.title)).toContain('The Sorting Room');

    const gold = recordFlight(plain.nextMeta, { logId: 'C10', status: 'cleared', goldInReach: true });
    expect(gold.reward).toMatchObject({ opensPage: false, firstClear: false, gold: true, postmarks: 3 });
    const again = recordFlight(gold.nextMeta, { logId: 'C10', status: 'cleared', goldInReach: true });
    expect(again.reward.postmarks).toBe(0);
    expect(again.nextMeta.restoredPages).toEqual(['C10']);
  });

  it('offers second class after five failures, never on a hard log', () => {
    let meta = save();
    for (let i = 0; i < 5; i += 1) {
      expect(offersSecondClass(meta, 'C1')).toBe(false);
      for (const logId of ['C1', 'C7'] as const) {
        meta = recordFlight(meta, { logId, status: 'lost', goldInReach: true }).nextMeta;
      }
    }
    expect(getFlightRecord(meta, 'C1')).toEqual({ attempts: 5, fails: 5, delivered: false, gold: false });
    expect(offersSecondClass(meta, 'C1')).toBe(true);
    expect(offersSecondClass(meta, 'C7')).toBe(false);
    const flight = startFlight('C1', { secondClass: true });
    expect(flight.hull).toBe(FLIGHT_LOGS.C1.hull + SECOND_CLASS_HULL);
    expect(flight.goldInReach).toBe(false);
    expect(startFlight('C7', { secondClass: true }).hull).toBe(FLIGHT_LOGS.C7.hull);
  });

  it('gives older version 2 saves an empty record', () => {
    const { flightLogs: _none, ...older } = save({ totalRuns: 4 });
    expect(migrateMetaSave(older)).toMatchObject({ totalRuns: 4, flightLogs: {} });
  });
});

describe('The Sorting Room', () => {
  const layouts: Record<SortingRule, BarrelState> = {
    free: barrel('twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'flak_canister', 'clockwork_mine'),
    jammed: barrel(null, 'twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'flak_canister'),
    reversed: barrel('clockwork_mine', 'flak_canister', 'heavy_brass', 'on_hit_trigger', 'rivet_bolt', 'twin_barrel'),
    welded: barrel('twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'flak_canister', 'heavy_brass', 'clockwork_mine'),
  };

  it('has a gold layout for every rule', () => {
    for (const [rule, layout] of Object.entries(layouts)) {
      expect(checkSorting(layout, rule as SortingRule), rule).toMatchObject({ tidy: true, problem: null, idle: {} });
    }
  });

  it('points at the slot the player sees when the barrel fires backwards', () => {
    expect(Object.keys(checkSorting(layouts.reversed, 'free').idle)).toContain('5');
    const check = checkSorting(layouts.free, 'reversed');
    expect(Object.keys(check.idle)).toContain('0');
    expect(check.tidy).toBe(false);
  });

  it('calls out the trigger that waits for frost, and the gun it swallows', () => {
    const { idle } = checkSorting(barrel('rivet_bolt', 'on_shatter_trigger', 'flak_canister', null, null, null), 'free');
    expect(Object.keys(idle)).toEqual(['1', '2']);
  });

  it('will not take off without a gun or with an empty weld', () => {
    expect(checkSorting(barrel('heavy_brass', null, null, null, null, null), 'free').problem).toBeTruthy();
    expect(checkSorting(barrel('twin_barrel', 'rivet_bolt', 'flak_canister', 'heavy_brass', 'clockwork_mine', null), 'welded').problem).toBeTruthy();
  });

  it('moves modules without losing any, and keeps the jammed slot shut', () => {
    let state = startFlight('C10');
    const count = (s: FlightState) => s.barrel.slots.filter(Boolean).length + s.barrel.reserve.length;
    expect(count(state)).toBe(8);
    state = sortModule(state, { place: 'slot', index: 0 }, { place: 'tray', index: 2 });
    expect(state.barrel.slots[0]).toBeNull();
    state = sortModule(state, { place: 'tray', index: 0 }, { place: 'slot', index: 0 });
    expect(state.barrel.slots[0]?.archetypeId).toBe('flak_canister');
    expect(count(state)).toBe(8);

    state = finishFight(launch(state).state, won(90));
    expect(state.fight).toBe(1);
    expect(state.barrel.slots[0]).toBeNull();
    expect(count(state)).toBe(8);
    expect(sortModule(state, { place: 'tray', index: 0 }, { place: 'slot', index: 0 }).barrel).toBe(state.barrel);
  });

  it('repairs after the second fight and keeps gold only for tidy barrels', () => {
    let state = startFlight('C10');
    expect(getTakeOffProblem(state)).toBeNull();
    expect(launch(state).state.goldInReach).toBe(false);
    for (const rule of FLIGHT_LOGS.C10.fights.map((f) => f.sorting!)) {
      state = finishFight(launch({ ...state, barrel: layouts[rule] }).state, won(50));
      if (state.fight === 2) expect(state.hull).toBe(90);
    }
    expect(state).toMatchObject({ status: 'cleared', goldInReach: true });
  });
});

describe("Calloway's Ante", () => {
  it('deals one of each hand and pays double for a won bet', () => {
    const start = startFlight('C7', { rng: createSeededRng(3) });
    expect([...start.hands].sort()).toEqual(['even', 'strong', 'weak']);
    const { state, encounter } = launch(placeBet({ ...start, hands: ['strong', 'weak', 'even'] }, 30));
    expect(encounter.currentHull).toBe(70);
    expect(encounter.encounter.flight).toMatchObject({ rookStakes: 3 });
    expect(finishFight(state, won(70))).toMatchObject({ hull: 130, bet: 0, status: 'ready', fight: 1 });
    expect(finishFight(state, won(120)).hull).toBe(160);
    expect(finishFight(state, LOST).status).toBe('lost');
  });

  it('refuses a bet that would empty the hull bar', () => {
    const state = { ...startFlight('C7'), hull: 20 };
    expect(placeBet(state, 20).bet).toBe(0);
    expect(placeBet(state, 10).bet).toBe(10);
  });

  it('gives gold for leaving with 60 hull', () => {
    const last = launch({ ...startFlight('C7'), fight: 2 }).state;
    expect(finishFight(last, won(60)).goldInReach).toBe(true);
    expect(finishFight(last, won(59))).toMatchObject({ status: 'cleared', goldInReach: false });
  });
});

describe('Empty Chamber', () => {
  const at = (fight: number, patch: Partial<FlightState> = {}) => ({ ...startFlight('C6'), fight, ...patch });

  it('bolts helpers in front of the guns and guns behind them, for good', () => {
    const helper = launch(chooseOffer(at(1), 'homing_vane')).state;
    expect(helper.barrel.slots.slice(0, 3).map((m) => m?.archetypeId)).toEqual(['homing_vane', 'heavy_brass', 'rail_slug']);
    const gun = launch(chooseOffer(at(1), 'chaff_canister')).state;
    expect(gun.barrel.slots[2]?.archetypeId).toBe('chaff_canister');
    expect(finishFight(gun, won(100)).barrel).toBe(gun.barrel);
  });

  it('gets slower with every slot filled, and normal with none', () => {
    const bare = at(1);
    const plain = compileBarrelPlan(bare.barrel).blocks[0].fireIntervalSec;
    expect(compileFlightPlan(bare).blocks[0].fireIntervalSec).toBeCloseTo(plain);
    const full = compileFlightPlan(chooseOffer(bare, 'chaff_canister'));
    expect(full.blocks[0].fireIntervalSec).toBeGreaterThan(plain);
  });

  it('takes the last repair back when the boss offer is taken', () => {
    const boss = at(4, { hull: 90, hullGained: 30 });
    expect(launch(boss).state.hull).toBe(90);
    expect(launch(chooseOffer(boss, 'armor_shredder')).state.hull).toBe(60);
  });

  it('swaps two squads, with their offers, every other attempt', () => {
    const odd = { ...startFlight('C6', { attempt: 1 }), fight: 1 };
    expect(getFight(odd).name).toBe('Column');
    expect(getFight(odd).repairAfter).toBe(30);
    expect(getFight({ ...odd, fight: 2 }).name).toBe('Scouts');
    expect(getFight({ ...odd, fight: 3 }).name).toBe('Snipers');
  });
});

describe('Marked Card', () => {
  const opts = { ownedRelicIds: [], barrel: barrel('rivet_bolt'), pool: ['golden_compass', 'field_canteen'] as const };
  it('puts two different relics on the table', () => {
    expect(rollEliteRelics(opts)).toHaveLength(1);
    const two = rollEliteRelics({ ...opts, ownedRelicIds: ['marked_card'] });
    expect(new Set(two.map((r) => r.id)).size).toBe(2);
    expect(rollEliteRelics({ ...opts, ownedRelicIds: ['marked_card'], pool: ['golden_compass'] })).toHaveLength(1);
  });
});

describe('Flight rules in the engine', () => {
  const originalRandom = Math.random;
  afterEach(() => {
    Math.random = originalRandom;
  });

  function startEngine(state: FlightState) {
    installHeadlessBrowserGlobals();
    const engine = new WinghoundEngine(createHeadlessCanvas(), {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });
    engine.setAutoFireEnabled(false);
    engine.startEncounter(launch(state).encounter);
    return engine;
  }

  it('sends the same cats from the same places whatever the dice say', () => {
    const watch = (seed: number) => {
      Math.random = createSeededRng(seed);
      const engine = startEngine(startFlight('C1'));
      const seen: string[] = [];
      for (let i = 0; i < 240; i += 1) {
        engine.world.player.invulnTimer = 1;
        engine.step(1 / 60);
        for (const s of engine.world.spawnWarnings) {
          const key = `${s.kind}@${Math.round(s.x)},${Math.round(s.y)}`;
          if (!seen.includes(key)) seen.push(key);
        }
      }
      engine.destroy();
      return seen;
    };
    const first = watch(1);
    expect(first).toHaveLength(4);
    expect(watch(2)).toEqual(first);
  });

  it('bounces a bullet once, slower and by the angle, but not point-blank', () => {
    const engine = startEngine(startFlight('C1'));
    const w = engine.world;
    const attack = { damage: 5, accuracy: 100, isHeavy: false, isBoss: false };
    const ab = w.arenaBounds;
    w.player.invulnTimer = 99;
    const shoot = (fromEdge: number) => {
      spawnEnemyBullet(w, ab.minX + fromEdge, 400, Math.PI * 0.9, 300, 6, 'crimson_orb', attack);
      return w.enemyBullets.find((b) => b.active)!;
    };
    const far = shoot(300);
    const { vx, vy } = far;
    for (let i = 0; i < 90 && !far.returned; i += 1) updateEnemyBullets(w, 1 / 60, () => {});
    expect(far.returned).toBe(true);
    expect(far.vx).toBeCloseTo(-vx * 0.75);
    expect(far.vy).toBeCloseTo(vy * 0.75);
    far.active = false;

    const near = shoot(30);
    for (let i = 0; i < 40; i += 1) updateEnemyBullets(w, 1 / 60, () => {});
    expect(near.returned).toBe(false);
    expect(near.active).toBe(false);
    engine.destroy();
  });

  const fly = (engine: WinghoundEngine, sec: number, each: () => void = () => {}) => {
    for (let i = 0; i < sec * 60 && engine.world.player.hp > 0; i += 1) {
      each();
      engine.step(1 / 60);
    }
  };

  it('counts the clock down, and drains hull at zero instead of ending the flight', () => {
    const engine = startEngine({ ...startFlight('C2'), clockLeft: 1 });
    const w = engine.world;
    fly(engine, 3, () => (w.player.invulnTimer = 1));
    expect(w.flightSky!.clockLeft).toBe(0);
    expect(w.player.hp).toBeLessThan(57.5);
    expect(w.player.hp).toBeGreaterThan(54);
    engine.destroy();
  });

  it('gives one second for each bullet rolled through', () => {
    const engine = startEngine(startFlight('C2'));
    const w = engine.world;
    const before = w.flightSky!.clockLeft;
    const attack = { damage: 5, accuracy: 100, isHeavy: false, isBoss: false };
    spawnEnemyBullet(w, w.player.x, w.player.y, 0, 0, 6, 'crimson_orb', attack);
    w.player.dashTimer = 0.2;
    fly(engine, 0.1);
    expect(w.flightSky!.clockLeft).toBeCloseTo(before + 1 - 0.1, 1);
    engine.destroy();
  });

  it('keeps the guns silent until a roll', () => {
    const engine = startEngine(startFlight('C9'));
    const w = engine.world;
    engine.setAutoFireEnabled(true);
    fly(engine, 4, () => (w.player.invulnTimer = 1));
    expect(w.volleyCount).toBe(0);
    engine.triggerDash();
    fly(engine, 1, () => (w.player.invulnTimer = 1));
    expect(w.volleyCount).toBeGreaterThan(1);
    engine.destroy();
  });

  it('stops most damage at a plate until it carries five acid', () => {
    const engine = startEngine(startFlight('C3'));
    const w = engine.world;
    fly(engine, 3, () => (w.player.invulnTimer = 1));
    const cat = w.enemies[0];
    cat.armor = 0;
    cat.armorBrokenTimer = 0;
    cat.corrodedStacks = 0;
    cat.hp = cat.maxHp;
    const hit = () => {
      const before = cat.hp;
      dealEnemyDamage(w, cat, 20);
      return before - cat.hp;
    };
    expect(hit()).toBe(4);
    expect(w.stageDamageDealt).toBeGreaterThan(0);
    cat.corrodedStacks = 5;
    cat.corrodedTimer = 4;
    expect(hit()).toBeGreaterThanOrEqual(20);
    engine.destroy();
  });

  it('closes the sky from the top and drains hull inside the cloud', () => {
    const engine = startEngine(startFlight('C8'));
    const w = engine.world;
    fly(engine, 25, () => {
      w.player.invulnTimer = 1;
      w.enemies.forEach((e) => (e.hp = e.maxHp));
    });
    const edge = getCloudEdge(w)!;
    expect(edge).toBeGreaterThan(w.arenaBounds.minY);
    const before = w.player.hp;
    fly(engine, 1, () => {
      w.player.invulnTimer = 1;
      w.player.y = edge - 30;
    });
    expect(before - w.player.hp).toBeCloseTo(4, 0);
    engine.destroy();
  });

  it('ends the wind after 45 seconds, and counts the parts that were caught', () => {
    const engine = startEngine({ ...startFlight('C8'), fight: 4 });
    const w = engine.world;
    fly(engine, 44, () => {
      const part = w.flightSky!.parts.find((f) => f.state === 'falling');
      if (part) Object.assign(w.player, { x: part.x, y: Math.max(part.y, 420) });
    });
    expect(w.flightSky!.partsCaught).toBe(9);
    expect(w.victoryExitSec).toBe(0);
    fly(engine, 2);
    expect(w.victoryExitSec).toBeGreaterThan(0);
    engine.destroy();
  });

  it('runs the spring down, speeds the boss up once it is empty, and winds it back after a win', () => {
    const engine = startEngine({ ...startFlight('C12'), clockLeft: 1 });
    const w = engine.world;
    expect(getBossPace(w)).toBe(1);
    fly(engine, 9, () => (w.player.invulnTimer = 1));
    expect(getBossPace(w)).toBeGreaterThan(1);
    const report = { ...engine.getRunStats(), outcome: 'clear' as const, remainingHull: 50 };
    const next = finishFight({ ...startFlight('C12'), status: 'flying' }, report);
    expect(next).toMatchObject({ clockLeft: 42, springEmpty: true, hull: 70 });
    engine.destroy();
  });

  it('ends the flight when the barge goes down', () => {
    const engine = startEngine({ ...startFlight('C5'), bargeHull: 1 });
    const w = engine.world;
    const attack = { damage: 5, accuracy: 100, isHeavy: false, isBoss: false };
    spawnEnemyBullet(w, w.flightSky!.barge!.x, w.flightSky!.barge!.y, 0, 0, 6, 'crimson_orb', attack);
    engine.step(1 / 60);
    const lost = finishFight({ ...startFlight('C5'), status: 'flying' }, engine.getRunStats());
    expect(w.flightSky!.barge!.hull).toBe(0);
    expect(lost.bargeHull).toBe(0);
    engine.destroy();
  });

  it('fires at most four plain shots, and only on the beat', () => {
    const engine = startEngine(startFlight('C11'));
    const w = engine.world;
    let most = 0;
    let last = 0;
    fly(engine, 12, () => {
      w.player.invulnTimer = 1;
      const beat = w.metrics.enemyShotsFired;
      most = Math.max(most, beat - last);
      last = beat;
    });
    expect(last).toBeGreaterThan(4);
    expect(most).toBeLessThanOrEqual(4);
    engine.destroy();
  });

  it('never has more than 60 enemy bullets up in Return to Sender', () => {
    const engine = startEngine(startFlight('C1'));
    const attack = { damage: 5, accuracy: 100, isHeavy: false, isBoss: false };
    for (let i = 0; i < 100; i += 1) {
      spawnEnemyBullet(engine.world, 500, 300, i, 100, 6, 'crimson_orb', attack);
    }
    expect(engine.world.activeEnemyBulletCount).toBe(60);
    engine.destroy();
  });
});
