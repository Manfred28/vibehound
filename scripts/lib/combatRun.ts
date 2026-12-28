/**
 * Flies one full 3-act run on the real `WinghoundEngine` with the automated pilot
 * (docs/VERIFICATION_RULES.md).
 *
 * Map, reward, bazaar and hangar rules mirror `src/hooks/useRoguelikeRun.ts`, which is a React hook
 * and cannot run here. Keep the scrip, heal and tune-up numbers below in step with it.
 */
import { getStarterPlane } from '../../src/game/airframes/starterPlanes';
import { getBossRecovery, getHangarSupply } from '../../src/game/ascension';
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import { compileRunDefense } from '../../src/game/flight/defense';
import { CHART_PAGES, getBossPools, getModulePool, getRelicPool, getRunStrength } from '../../src/game/meta/chartPages';
import { createDefaultMetaSave } from '../../src/game/meta/metaProgression';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  rollModuleDraftChoices,
  rollRareModuleOffer,
} from '../../src/game/ordnance/draftPool';
import { upgradeModuleItem } from '../../src/game/ordnance/moduleCatalog';
import { getBossRelic } from '../../src/game/relics/relicCatalog';
import { rollEliteRelics } from '../../src/game/relics/relicOffers';
import {
  getRelicEncounterClearHullHeal,
  getRelicHangarRepairFraction,
  getRelicNodeClearScripBonus,
} from '../../src/game/relics/relicHooks';
import { moveTuneUp, rollHangarVisit } from '../../src/game/runMap/hangar';
import { generateBazaarStock } from '../../src/game/runMap/bazaarStock';
import { getDraftRerollCost } from '../../src/game/runMap/draftReroll';
import { getClearScrip } from '../../src/game/runMap/scripPay';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../../src/game/runMap/mapGenerator';
import { buildCombatEncounter } from '../../src/game/runMap/nodeEncounters';
import {
  AIRSPACE_FRONT_SPECS,
} from '../../src/game/runMap/routeFeatures';
import type {
  AirframeTweakId,
  AscensionLevel,
  BarrelState,
  BossKindId,
  CombatEncounterConfig,
  FieldTuneUp,
  HangarStationId,
  ModuleArchetypeId,
  ModuleItem,
  RelicId,
  RunMapNode,
  RunStats,
  StarterPlaneId,
} from '../../src/game/types';
import { canFitRetrofitAt, fitRetrofit, rollAirframeRetrofitChoices } from '../../src/game/upgrades/airframeRetrofits';
import { rollFieldTuneUpChoices } from '../../src/game/upgrades/fieldTuneUps';
import { optimizeBarrelOrder, pickBestDraftChoice } from './barrelPolicy';
import { flyUntilOver } from './flyFight';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from './headlessEngine';

export interface FightRecord {
  act: 1 | 2 | 3;
  nodeType: CombatEncounterConfig['nodeType'];
  bossKind?: BossKindId;
  outcome: 'clear' | 'death' | 'stall';
  /** Simulated seconds from launch to the last kill (boss loot window excluded). */
  seconds: number;
  hullLost: number;
  maxHull: number;
  /** Unspent Brass Scrip going into the fight. */
  scripBank: number;
  /** Scrip picked up in the fight. */
  scripCoins: number;
  /** Everything a won fight paid: coins, the stop's own pay and relics. */
  scripEarned: number;
  damageBySource: Record<string, number>;
  kinematicDowngraded: number;
}

export interface CombatRunResult {
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  seed: number;
  outcome: 'victory' | 'death' | 'stall';
  fights: FightRecord[];
  scripEarned: number;
  /** Scrip in hand on entering each Bazaar. */
  bazaarPurses: { act: 1 | 2 | 3; scrip: number }[];
  modules: string[];
  hadNaN: boolean;
}

interface Loadout {
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  hull: number;
  scrip: number;
  barrel: BarrelState;
  relicIds: RelicId[];
  tweaks: AirframeTweakId[];
  elitesSlain: number;
  rerollsLeft: number;
  /** The pilot never picks bosses, so Known Route does nothing here. */
  strength: ReturnType<typeof getRunStrength>;
  modulePool?: readonly ModuleArchetypeId[];
  relicPool?: readonly RelicId[];
  finalBossRelicOut: boolean;
  offeredRareIds: ModuleArchetypeId[];
}

function defenseOf(r: Loadout) {
  return compileRunDefense({ ...r, airframeTweaks: r.tweaks, bonusHull: r.strength.bonusHull });
}

function dpsOf(r: Loadout, barrel = r.barrel, relicIds = r.relicIds): number {
  return compileBarrelPlan(barrel, relicIds, defenseOf(r).spreadReductionMult).estimatedDps;
}

function addModule(r: Loadout, mod: ModuleItem): boolean {
  const added = addOrFuseModuleInBarrel(r.barrel, mod);
  if (added.result === 'full') return false;
  r.barrel = optimizeBarrelOrder(added.barrel, r.relicIds, defenseOf(r).spreadReductionMult);
  return true;
}

function addRelic(r: Loadout, id: RelicId): void {
  const before = defenseOf(r).maxHull;
  if (!r.relicIds.includes(id)) r.relicIds = [...r.relicIds, id];
  const after = defenseOf(r).maxHull;
  r.hull = Math.min(after, r.hull + Math.max(0, after - before));
}

/** Scrip the pilot keeps for the next Bazaar when it pays for a new crate. */
const REROLL_RESERVE = 100;

/** Worth keeping the crate for: adds at least 12% estimated DPS. */
function isGoodPick(r: Loadout, pick: ModuleItem | null): boolean {
  const trial = { ...r };
  return pick !== null && addModule(trial, pick) && dpsOf(trial) >= dpsOf(r) * 1.12;
}

/** The barrel with the best estimated DPS, or null if none beats today's by 2%. */
function bestUpgrade(r: Loadout, candidates: BarrelState[]): BarrelState | null {
  let best: BarrelState | null = null;
  let bestDps = dpsOf(r) * 1.02;
  for (const barrel of candidates) {
    const dps = dpsOf(r, barrel);
    if (dps > bestDps) {
      bestDps = dps;
      best = barrel;
    }
  }
  return best;
}

/** Every way to fit one of the offered slot tune-ups. */
function fitCandidates(r: Loadout, choices: FieldTuneUp[]): BarrelState[] {
  const fits: BarrelState[] = [];
  for (const c of choices) {
    if (c.kind !== 'slot_enchant') continue;
    for (let slot = 0; slot < r.barrel.slotCount; slot += 1) {
      if (!r.barrel.slots[slot]) continue;
      const { kind: _kind, ...enchant } = c;
      fits.push({ ...r.barrel, enchantments: { ...r.barrel.enchantments, [slot]: enchant } });
    }
  }
  return fits;
}

/** Takes the tune-up (and barrel slot) with the best estimated DPS, else a hull tweak. */
function applyBestTuneUp(r: Loadout, choices: FieldTuneUp[]): void {
  const bestBarrel = bestUpgrade(r, fitCandidates(r, choices));
  if (bestBarrel) {
    r.barrel = bestBarrel;
    return;
  }
  const tweak =
    choices.find((c) => c.id === 'reinforced_bulkhead') ?? choices.find((c) => c.kind === 'airframe_tweak');
  if (tweak?.kind !== 'airframe_tweak') return;
  r.tweaks = [...r.tweaks, tweak.id];
  if (tweak.id === 'extra_wing_clamp') {
    r.barrel = { ...r.barrel, reserveCapacity: Math.min(4, r.barrel.reserveCapacity + 1) };
  }
  r.hull = Math.min(defenseOf(r).maxHull, r.hull + (tweak.id === 'reinforced_bulkhead' ? 15 : 0));
}

/** Repairs and shops when hurt, hunts elites when healthy, otherwise takes the plain fight. */
function chooseNode(r: Loadout, options: RunMapNode[], rng: () => number): RunMapNode {
  const health = r.hull / defenseOf(r).maxHull;
  const appeal: Record<RunMapNode['type'], number> = {
    hangar: health < 0.6 ? 5 : 2,
    // The Baron has to be shot down first, so he is no place to limp to for a repair.
    bazaar: health < 0.5 ? 0 : r.scrip >= 80 ? 2.5 : 1,
    elite: health > 0.7 ? 3 : -1,
    sky_event: 1.5,
    skirmish: 1.5,
    boss: 0,
  };
  let best = options[0];
  let bestScore = -Infinity;
  for (const node of options) {
    const allElite = node.type === 'skirmish' && node.skirmishIntel === 'armored_escort';
    const score = (allElite ? Math.min(1.5, appeal.elite) : appeal[node.type]) + rng();
    if (score > bestScore) {
      best = node;
      bestScore = score;
    }
  }
  return best;
}

function visitBazaar(r: Loadout, node: RunMapNode, rng: () => number): void {
  const def = defenseOf(r);
  const stock = generateBazaarStock({
    nodeId: node.id,
    barrel: r.barrel,
    relicIds: r.relicIds,
    maxHull: def.maxHull,
    modulePool: r.modulePool,
    relicPool: r.relicPool,
    ascension: r.ascension,
    rng,
  });
  if (r.hull < def.maxHull * 0.7 && r.scrip >= stock.repairCost) {
    r.scrip -= stock.repairCost;
    r.hull = Math.min(def.maxHull, r.hull + stock.repairAmount);
  }
  if (stock.relic && r.scrip >= stock.relic.price) {
    r.scrip -= stock.relic.price;
    addRelic(r, stock.relic.relic.id);
  }
  const affordable = stock.modules.filter((m) => m.price <= r.scrip);
  const pick = pickBestDraftChoice(
    r.barrel,
    affordable.map((m) => m.module),
    r.relicIds,
    def.spreadReductionMult
  );
  const offer = affordable.find((m) => m.module === pick);
  if (offer && addModule(r, offer.module)) r.scrip -= offer.price;
}

function forgeCandidates(r: Loadout): BarrelState[] {
  return r.barrel.slots.flatMap((item, i) => {
    if (!item || item.upgraded) return [];
    const slots = [...r.barrel.slots];
    slots[i] = upgradeModuleItem(item);
    return [{ ...r.barrel, slots }];
  });
}

function moveCandidates(r: Loadout): BarrelState[] {
  return Object.keys(r.barrel.enchantments).flatMap((from) =>
    Array.from({ length: r.barrel.slotCount }, (_, to) => moveTuneUp(r.barrel, Number(from), to))
  );
}

/**
 * Repairs when hurt, else does the job that adds the most estimated DPS. It never trades modules
 * in: estimated DPS is too rough to compare different modules, and trades made on it cost the
 * pilot about 9 points of win rate.
 */
function visitHangar(r: Loadout, rng: () => number): void {
  const def = defenseOf(r);
  const visit = rollHangarVisit({ ...r, airframeTweaks: r.tweaks }, rng);
  const has = (station: HangarStationId) => visit.hangarStations.includes(station);
  const forged = has('forge') ? forgeCandidates(r) : [];
  const best =
    r.hull < def.maxHull * 0.7
      ? null
      : bestUpgrade(r, [
          ...forged,
          ...(has('move_tune_up') ? moveCandidates(r) : []),
          ...fitCandidates(r, visit.hangarTuneUpChoices),
        ]);
  if (best) {
    r.barrel = best;
    if (forged.includes(best) && r.relicIds.includes('ace_mechanic')) {
      r.hull = Math.min(def.maxHull, r.hull + 15);
    }
    return;
  }
  if (r.hull >= def.maxHull && has('tune_up')) {
    applyBestTuneUp(r, visit.hangarTuneUpChoices);
    return;
  }
  const repairFraction = getRelicHangarRepairFraction(r.relicIds) * getHangarSupply(r.ascension);
  r.hull = Math.min(def.maxHull, r.hull + Math.round(def.maxHull * repairFraction));
}

function rollRare(r: Loadout, rng: () => number): ModuleItem | null {
  const rare = rollRareModuleOffer(r.offeredRareIds, r.modulePool, rng);
  if (rare) r.offeredRareIds.push(rare.archetypeId);
  return rare;
}

function collectCombatRewards(
  r: Loadout,
  node: RunMapNode,
  stats: RunStats,
  act: 1 | 2 | 3,
  bossKind: BossKindId,
  firstNode: boolean,
  rng: () => number
): number {
  const bossRelic = getBossRelic(bossKind).id;
  const isElite = stats.nodeType === 'elite';
  const isBoss = stats.nodeType === 'boss';
  if (isElite) r.elitesSlain += 1;
  const frontSpec = node.airspaceFront ? AIRSPACE_FRONT_SPECS[node.airspaceFront] : null;
  const stop = isBoss ? 'boss' : isElite ? 'elite' : stats.nodeType === 'sky_event' ? 'event' : 'skirmish';
  const scrip = stats.scripCollected + getClearScrip(stop, node) + getRelicNodeClearScripBonus(r.relicIds, isElite);
  r.scrip += scrip;

  const maxHull = defenseOf(r).maxHull;
  const frontHeal =
    !isBoss && frontSpec && frontSpec.clearHullHealFrac > 0
      ? Math.round(maxHull * frontSpec.clearHullHealFrac)
      : 0;
  const bossHeal = isBoss ? Math.round(maxHull * (getBossRecovery(r.ascension) + r.strength.bossRecoveryBonus)) : 0;
  r.hull = Math.min(
    maxHull,
    Math.max(1, stats.remainingHull) + getRelicEncounterClearHullHeal(r.relicIds) + frontHeal + bossHeal
  );

  if (isBoss) {
    if (act === 3) return scrip;
    addRelic(r, bossRelic);
    r.barrel = expandBarrelSlots(r.barrel, 2);
    let best = r.barrel;
    let bestDps = -1;
    // As in the game: the retrofits are rolled for the barrel the boss was beaten with, then the rare is taken.
    const choices = rollAirframeRetrofitChoices(r.barrel.retrofits, undefined, rng, r.barrel);
    const rare = rollRare(r, rng);
    if (rare && pickBestDraftChoice(r.barrel, [rare], r.relicIds, defenseOf(r).spreadReductionMult)) addModule(r, rare);
    best = r.barrel;
    const fits = choices.flatMap((c) =>
      c.slotBased
        ? r.barrel.slots.flatMap((_, i) => (canFitRetrofitAt(c.id, r.barrel, i) ? [fitRetrofit(r.barrel, c.id, i)] : []))
        : [fitRetrofit(r.barrel, c.id, 0)]
    );
    for (const barrel of fits) {
      const dps = dpsOf(r, barrel);
      if (dps > bestDps) {
        bestDps = dps;
        best = barrel;
      }
    }
    r.barrel = best;
    r.hull = Math.min(defenseOf(r).maxHull, r.hull);
    return scrip;
  }

  const spread = defenseOf(r).spreadReductionMult;
  const rollCrate = (isReroll = false, excludeIds?: ModuleArchetypeId[]) =>
    rollModuleDraftChoices({
      barrel: r.barrel,
      relicIds: r.relicIds,
      pool: r.modulePool,
      isFirstDraft: firstNode,
      skirmishIntel: node.skirmishIntel,
      guaranteeUpgraded: frontSpec?.upgradesDraftCard,
      recommendFit: isReroll,
      excludeIds,
      rng,
    });
  let crate = rollCrate(false);
  const rare = isElite ? rollRare(r, rng) : null;
  if (rare) crate = [...crate.slice(0, -1), rare];
  let pick = pickBestDraftChoice(r.barrel, crate, r.relicIds, spread);
  let paidRerolls = 0;
  for (;;) {
    const cost = getDraftRerollCost(r.rerollsLeft, paidRerolls);
    if (cost === null || r.scrip < cost + (cost > 0 ? REROLL_RESERVE : 0) || isGoodPick(r, pick)) break;
    if (cost === 0) r.rerollsLeft -= 1;
    else paidRerolls += 1;
    r.scrip -= cost;
    crate = rollCrate(
      true,
      crate.map((m) => m.archetypeId)
    );
    pick = pickBestDraftChoice(r.barrel, crate, r.relicIds, spread);
  }
  if (pick) addModule(r, pick);
  if (isElite) {
    // The pilot has no taste in relics, so Marked Card does not change what it takes.
    const [relic] = rollEliteRelics({
      ownedRelicIds: r.relicIds,
      barrel: r.barrel,
      pool: r.relicPool,
      modulePool: r.modulePool,
      bossRelic: act === 3 && r.finalBossRelicOut && !r.relicIds.includes(bossRelic) ? getBossRelic(bossKind) : null,
      rng,
    });
    if (relic) addRelic(r, relic.id);
  }
  if (node.type === 'sky_event') applyBestTuneUp(r, rollFieldTuneUpChoices(3, r.tweaks, rng));
  return scrip;
}

export function runCombatRun(planeId: StarterPlaneId, ascension: AscensionLevel, seed: number, freshChart = false, ledger = false): CombatRunResult {
  installHeadlessBrowserGlobals();
  const origRandom = Math.random;
  // Engine rolls and run choices use separate streams, so a combat change does not reshuffle drafts.
  Math.random = createSeededRng(seed * 31 + 7);
  const rng = createSeededRng(seed * 17 + 3);

  let ended: RunStats | null = null;
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: (stats) => {
      ended = stats;
    },
    onGameOver: (stats) => {
      ended = stats;
    },
  });
  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(true);

  const plane = getStarterPlane(planeId);
  // A fresh chart is what a new player flies; otherwise everything is unlocked.
  const newSave = createDefaultMetaSave();
  // What a player has bought by the time they fly this rank: each win below it opened a tier.
  const cleared = { ...newSave, highestAscensionCleared: ascension - 1, bossKills: { boss_ignis: 1 } };
  const strength = getRunStrength({
    ...cleared,
    restoredPages: ledger
      ? CHART_PAGES.filter((p) => p.strength && (p.sheet === 1 || ascension > 1) && (p.gate?.isMet(cleared) ?? true)).map((p) => p.id)
      : [],
  });
  const starter = createStarterBarrel(planeId);
  const r: Loadout = {
    strength,
    rerollsLeft: strength.rerollsLeft,
    ...(freshChart && {
      modulePool: getModulePool(newSave, planeId),
      relicPool: getRelicPool(newSave),
    }),
    finalBossRelicOut: !freshChart,
    planeId,
    ascension,
    hull: 0,
    scrip: 30 + strength.bonusScrip,
    barrel: { ...starter, reserveCapacity: starter.reserveCapacity + strength.bonusReserve },
    relicIds: [plane.starterRelicId],
    tweaks: [],
    elitesSlain: 0,
    offeredRareIds: [],
  };
  r.hull = defenseOf(r).maxHull;

  const result: CombatRunResult = {
    planeId,
    ascension,
    seed,
    outcome: 'victory',
    fights: [],
    scripEarned: 0,
    bazaarPurses: [],
    modules: [],
    hadNaN: false,
  };

  const fly = (encounter: CombatEncounterConfig): RunStats | null => {
    const def = defenseOf(r);
    ended = null;
    engine.startEncounter({
      encounter,
      planeId,
      currentHull: r.hull,
      castPlan: compileBarrelPlan(r.barrel, r.relicIds, def.spreadReductionMult),
      defenseProfile: def,
      relicIds: r.relicIds,
      safeReturn: r.strength.safeReturnLeft,
      scrip: r.scrip,
    });
    const { killFrame, frame, hadNaN } = flyUntilOver(engine, () => ended !== null);
    const w = engine.world;
    if (hadNaN) result.hadNaN = true;
    const stats = ended as RunStats | null;
    if (stats?.safeReturnUsed) r.strength = { ...r.strength, safeReturnLeft: false };
    result.fights.push({
      act: encounter.act,
      nodeType: encounter.nodeType,
      bossKind: encounter.bossKind,
      outcome: stats ? stats.outcome : 'stall',
      seconds: (killFrame || frame) / 60,
      hullLost: w.stageDamageTakenHull,
      maxHull: def.maxHull,
      scripBank: r.scrip,
      scripCoins: stats?.scripCollected ?? 0,
      scripEarned: 0,
      damageBySource: { ...w.stageDamageTakenBySource },
      kinematicDowngraded: w.metrics.kinematicDowngraded,
    });
    return stats;
  };

  const flyRun = (): CombatRunResult['outcome'] => {
    const map = generateRunMap(seed, freshChart ? getBossPools(newSave) : {}, ascension);
    let nodesCleared = 0;
    for (const act of [1, 2, 3] as const) {
      const actMap = getActMap(map, act);
      let current: string | null = null;
      for (let row = 0; row < actMap.rows; row += 1) {
        const reachable = getReachableNodeIds(actMap, current);
        const node = chooseNode(r, actMap.nodes.filter((n) => reachable.has(n.id)), rng);
        current = node.id;
        if (node.type === 'hangar') {
          visitHangar(r, rng);
        } else {
          const stats = fly(buildCombatEncounter(actMap, node, ascension));
          if (!stats) return 'stall';
          if (stats.outcome === 'death') return 'death';
          const earned = collectCombatRewards(r, node, stats, act, actMap.bossKind, nodesCleared === 0, rng);
          result.scripEarned += earned;
          result.fights[result.fights.length - 1].scripEarned = earned;
          if (stats.baronDefeated) {
            result.bazaarPurses.push({ act, scrip: r.scrip });
            visitBazaar(r, node, rng);
          }
          nodesCleared += 1;
        }
      }
    }
    return 'victory';
  };

  try {
    result.outcome = flyRun();
    result.modules = r.barrel.slots.filter((m): m is ModuleItem => Boolean(m)).map((m) => m.archetypeId);
    return result;
  } finally {
    engine.destroy();
    Math.random = origRandom;
  }
}
