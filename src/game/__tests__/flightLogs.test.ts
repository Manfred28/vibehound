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
  offersSecondClass,
  placeBet,
  retryStage,
  SECOND_CLASS_HULL,
  setSecondClass,
  sortModule,
  startFlight,
  takeOff,
  type FlightState,
} from '../challenges/flight';
import { FLIGHT_LOGS, type FlightLogId, type SortingRule } from '../challenges/flightLogs';
import {
  getFlightRecord,
  isFlightOpen,
  recordFlight,
  saveCheckpoint,
} from '../challenges/flightRecords';
import { checkSorting } from '../challenges/sorting';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { getBossPace, getCloudEdge, getShotDamage, holdsOwnFire } from '../engine/flightSky';
import { findSharedTarget } from '../engine/wingmate';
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

const ended = (logId: FlightLogId, status: 'cleared' | 'lost', goldInReach = false): FlightState => ({
  ...startFlight(logId),
  status,
  goldInReach,
});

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
      restoredPages: ['P08', 'P30', 'P31', 'P32', 'P33'],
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
    const plain = recordFlight(start, ended('C10', 'cleared'));
    expect(plain.reward).toEqual({ opensPage: true, firstClear: true, gold: false, postmarks: 4 });
    expect(getPageStatus(CHART_PAGES.find((p) => p.id === 'C10')!, plain.nextMeta).state).toBe('restored');
    expect(getRelicPool(plain.nextMeta)).toContain('palindrome_feed');
    expect(getLogbook(plain.nextMeta).map((s) => s.title)).toContain('The Sorting Room');

    const gold = recordFlight(plain.nextMeta, ended('C10', 'cleared', true));
    expect(gold.reward).toMatchObject({ opensPage: false, firstClear: false, gold: true, postmarks: 3 });
    const again = recordFlight(gold.nextMeta, ended('C10', 'cleared', true));
    expect(again.reward.postmarks).toBe(0);
    expect(again.nextMeta.restoredPages).toEqual(['C10']);
  });

  it('keeps logs short, and says what is new at every stage', () => {
    for (const log of Object.values(FLIGHT_LOGS)) {
      const max = log.id === 'C12' ? 5 : log.id === 'C8' ? 4 : 3;
      expect(log.fights.length, log.id).toBeLessThanOrEqual(max);
      for (const f of log.fights) expect(f.sorting ?? f.rules?.twist, `${log.id} ${f.name}`).toBeTruthy();
    }
  });

  it('flies only the lost stage again, with full hull and no gold', () => {
    const second = finishFight(launch(startFlight('C2')).state, won(12, { flight: { clockLeft: 5 } } as Partial<RunStats>));
    expect(second).toMatchObject({ fight: 1, hull: 60, clockLeft: 5, goldInReach: true, before: null });
    const lost = finishFight(launch(second).state, LOST);
    expect(lost).toMatchObject({ status: 'lost', fight: 1 });
    // Two stages are left, so the clock is topped up to a fair start.
    expect(retryStage(lost)).toMatchObject({
      status: 'ready', fight: 1, hull: 60, clockLeft: 44, goldInReach: false, stageLosses: 1,
    });
    const third = finishFight(launch(retryStage(lost)).state, won(30));
    expect(third).toMatchObject({ fight: 2, stageLosses: 0, goldInReach: false });
  });

  it('keeps the stage in the save until the log is cleared, and pays nothing for a loss', () => {
    const second = finishFight(launch(startFlight('C1')).state, won(50));
    const kept = saveCheckpoint(save(), second);
    expect(getFlightRecord(kept, 'C1').checkpoint?.fight).toBe(1);
    const { nextMeta, reward } = recordFlight(kept, finishFight(launch(second).state, LOST));
    expect(reward.postmarks).toBe(0);
    const reloaded = migrateMetaSave(JSON.parse(JSON.stringify(nextMeta)));
    expect(getFlightRecord(reloaded, 'C1')).toMatchObject({ attempts: 1, fails: 1, checkpoint: { fight: 1, stageLosses: 1 } });
    const done = recordFlight(reloaded, ended('C1', 'cleared')).nextMeta;
    expect(getFlightRecord(done, 'C1').checkpoint).toBeUndefined();
    expect(getFlightRecord(saveCheckpoint(kept, startFlight('C1')), 'C1').checkpoint).toBeUndefined();
  });

  it('drops a saved stage the log no longer has', () => {
    const kept = saveCheckpoint(save(), { ...startFlight('C1'), fight: 4 });
    expect(getFlightRecord(migrateMetaSave(kept), 'C1')).toEqual({ attempts: 0, fails: 0, delivered: false, gold: false });
  });

  it('offers second class after losing one stage three times, never on a hard log', () => {
    for (const logId of ['C1', 'C7'] as const) {
      let state = startFlight(logId);
      for (let i = 0; i < 3; i += 1) {
        expect(offersSecondClass(state)).toBe(false);
        state = retryStage(finishFight(launch(state).state, LOST));
      }
      expect(offersSecondClass(state)).toBe(logId === 'C1');
      const eased = setSecondClass(state, true);
      expect(eased.hull).toBe(FLIGHT_LOGS[logId].hull + (logId === 'C1' ? SECOND_CLASS_HULL : 0));
      expect(eased.goldInReach).toBe(false);
    }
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
    let state = { ...startFlight('C10'), fight: 1 };
    const count = (s: FlightState) => s.barrel.slots.filter(Boolean).length + s.barrel.reserve.length;
    expect(count(state)).toBe(8);
    state = sortModule(state, { place: 'slot', index: 1 }, { place: 'tray', index: 3 });
    expect(state.barrel.slots[1]).toBeNull();
    state = sortModule(state, { place: 'tray', index: 0 }, { place: 'slot', index: 1 });
    expect(state.barrel.slots[1]?.archetypeId).toBe('flak_canister');
    expect(count(state)).toBe(8);

    const jammed = startFlight('C10');
    expect(jammed.barrel.slots[0]).toBeNull();
    expect(count(jammed)).toBe(8);
    expect(sortModule(jammed, { place: 'tray', index: 0 }, { place: 'slot', index: 0 }).barrel).toBe(jammed.barrel);
  });

  it('starts every stage with full hull and keeps gold only for tidy barrels', () => {
    let state = startFlight('C10');
    expect(getTakeOffProblem(state)).toBeNull();
    expect(launch(state).state.goldInReach).toBe(false);
    for (const rule of FLIGHT_LOGS.C10.fights.map((f) => f.sorting!)) {
      state = finishFight(launch({ ...state, barrel: layouts[rule] }).state, won(50));
      if (state.status === 'ready') expect(state.hull).toBe(100);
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
  const at = (fight: number) => ({ ...startFlight('C6'), fight });

  it('bolts helpers in front of the guns and guns behind them, for good', () => {
    const helper = launch(chooseOffer(at(0), 'homing_vane')).state;
    expect(helper.barrel.slots.slice(0, 3).map((m) => m?.archetypeId)).toEqual(['homing_vane', 'heavy_brass', 'rail_slug']);
    const gun = launch(chooseOffer(at(0), 'chaff_canister')).state;
    expect(gun.barrel.slots[2]?.archetypeId).toBe('chaff_canister');
    expect(finishFight(gun, won(100)).barrel).toBe(gun.barrel);
  });

  it('gets slower with every slot filled, and normal with none', () => {
    const bare = at(0);
    const plain = compileBarrelPlan(bare.barrel).blocks[0].fireIntervalSec;
    expect(compileFlightPlan(bare).blocks[0].fireIntervalSec).toBeCloseTo(plain);
    const full = compileFlightPlan(chooseOffer(bare, 'chaff_canister'));
    expect(full.blocks[0].fireIntervalSec).toBeGreaterThan(plain);
  });

  it('swaps two squads, with their offers, every other flight', () => {
    const odd = startFlight('C6', { attempt: 1 });
    expect(getFight(odd).name).toBe('Column');
    expect(getFight({ ...odd, fight: 1 }).name).toBe('Scouts');
    expect(getFight({ ...odd, fight: 2 }).name).toBe('The Vault King');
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

  it('flies Nyx beside Buster, shooting at his target, until she turns for home', () => {
    const engine = startEngine(startFlight('C8'));
    const w = engine.world;
    const mate = w.flightSky!.wingmate!;
    w.castPlan = null;
    fly(engine, 12, () => {
      w.player.invulnTimer = 1;
    });
    expect(Math.hypot(mate.x - w.player.x, mate.y - w.player.y)).toBeLessThan(200);
    // The player's own guns are silent, so any damage is hers.
    expect(w.stageDamageDealt).toBeGreaterThan(0);
    const [ahead, behind] = w.enemies;
    Object.assign(w.player, { x: 600, y: 500, aimAngle: 0 });
    w.enemies = [ahead, behind];
    Object.assign(ahead, { x: 900, y: 500, hp: 50 });
    Object.assign(behind, { x: 500, y: 500, hp: 50 });
    expect(findSharedTarget(w)).toBe(ahead);
    engine.destroy();

    const last = startEngine({ ...startFlight('C8'), fight: 3 });
    const nyx = last.world.flightSky!.wingmate!;
    fly(last, 2.5);
    expect(nyx.gone).toBe(false);
    fly(last, 5);
    expect(nyx.gone).toBe(true);
    last.destroy();

    const other = startEngine(startFlight('C5'));
    expect(other.world.flightSky!.wingmate).toBeNull();
    other.destroy();
  });

  it('ends the wind after 45 seconds, and counts the parts that were caught', () => {
    const engine = startEngine({ ...startFlight('C8'), fight: 3 });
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
    expect(next).toMatchObject({ clockLeft: 42, springEmpty: true, hull: 100 });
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

  const HIT = { damage: 5, accuracy: 100, isHeavy: false, isBoss: false };

  it('takes three seconds off the clock for a hit from the second stage of Express Delivery on', () => {
    for (const [fight, cost] of [[0, 0], [1, 3]]) {
      const engine = startEngine({ ...startFlight('C2'), fight });
      const w = engine.world;
      const before = w.flightSky!.clockLeft;
      w.player.invulnTimer = 0;
      spawnEnemyBullet(w, w.player.x, w.player.y, 0, 0, 6, 'crimson_orb', HIT);
      fly(engine, 0.1);
      expect(w.stageHitsTaken).toBe(1);
      expect(w.flightSky!.clockLeft).toBeCloseTo(before - cost - 0.1, 1);
      engine.destroy();
    }
  });

  it('keeps the guns up longer after a roll through a bullet', () => {
    const engine = startEngine({ ...startFlight('C9'), fight: 1 });
    const w = engine.world;
    engine.triggerDash();
    fly(engine, 1 / 60);
    expect(w.flightSky!.engineSec).toBeCloseTo(1.1, 1);
    w.player.dashTimer = 0.2;
    spawnEnemyBullet(w, w.player.x, w.player.y, 0, 0, 6, 'crimson_orb', HIT);
    fly(engine, 1 / 60);
    expect(w.flightSky!.engineSec).toBeCloseTo(2.4, 1);
    engine.destroy();
  });

  it('grows an open plate back, and lets a warm gust empty every frost bar', () => {
    // The plane still shoots, and a hit or a kill would add stacks of its own.
    const holdFire = (w: WinghoundEngine['world']) => () => {
      w.player.invulnTimer = 1;
      for (const b of w.playerBullets) b.active = false;
    };
    const plates = startEngine({ ...startFlight('C3'), fight: 1 });
    const keepOpen = holdFire(plates.world);
    fly(plates, 3, keepOpen);
    const cat = plates.world.enemies[0];
    Object.assign(cat, { corrodedStacks: 5, corrodedTimer: 9, hp: 9999, maxHp: 9999 });
    fly(plates, 2.5, keepOpen);
    expect(cat.corrodedStacks).toBe(5);
    fly(plates, 0.7, keepOpen);
    expect(cat.corrodedStacks).toBe(0);
    plates.destroy();

    const front = startEngine({ ...startFlight('C4'), fight: 1 });
    fly(front, 3, holdFire(front.world));
    const cold = front.world.enemies[0];
    Object.assign(cold, { rimeStacks: 4, rimeTimer: 9 });
    front.world.flightSky!.gustLeft = 0.01;
    fly(front, 0.05, holdFire(front.world));
    expect(cold.rimeStacks).toBe(0);
    front.destroy();
  });

  it('sends the heavies after the barge wherever the plane is', () => {
    const engine = startEngine({ ...startFlight('C5'), fight: 1 });
    const w = engine.world;
    fly(engine, 4, () => (w.player.invulnTimer = 1));
    const heavy = w.enemies.find((e) => e.kind === w.biomeRegularKinds[1])!;
    const light = w.enemies.find((e) => e.kind === w.biomeRegularKinds[0])!;
    Object.assign(w.player, { x: heavy.x + 5, y: heavy.y });
    expect(holdsOwnFire(w, heavy)).toBe(true);
    Object.assign(w.player, { x: light.x + 5, y: light.y });
    expect(holdsOwnFire(w, light)).toBe(false);
    engine.destroy();
  });

  it('halves a shot that has not bounced, after the first stage of Return to Sender', () => {
    for (const [fight, direct] of [[0, 20], [1, 10]]) {
      const engine = startEngine({ ...startFlight('C1'), fight });
      expect(getShotDamage(engine.world, 20, false)).toBe(direct);
      expect(getShotDamage(engine.world, 20, true)).toBe(20);
      engine.destroy();
    }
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
