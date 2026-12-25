/**
 * Flies one full 3-act run on the real `WinghoundEngine` with the automated pilot
 * (docs/VERIFICATION_RULES.md).
 *
 * Map, reward, bazaar and hangar rules mirror `src/hooks/useRoguelikeRun.ts`, which is a React hook
 * and cannot run here. Keep the scrip, heal and tune-up numbers below in step with it.
 */
import { getStarterPlane } from '../../src/game/airframes/starterPlanes';
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import { compileFlatDefenseProfile } from '../../src/game/flight/defense';
import { getBossPools, getModulePool, getRelicPool } from '../../src/game/meta/chartPages';
import { createDefaultMetaSave } from '../../src/game/meta/metaProgression';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  rollModuleDraftChoices,
} from '../../src/game/ordnance/draftPool';
import { upgradeModuleItem } from '../../src/game/ordnance/moduleCatalog';
import { rollRelicOffer } from '../../src/game/relics/relicOffers';
import {
  getRelicEncounterClearHullHeal,
  getRelicHangarRepairFraction,
  getRelicNodeClearScripBonus,
} from '../../src/game/relics/relicHooks';
import { generateBazaarStock } from '../../src/game/runMap/bazaarStock';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
  getReachableNodeIds,
} from '../../src/game/runMap/mapGenerator';
import { buildCombatEncounter } from '../../src/game/runMap/nodeEncounters';
import type {
  AirframeTweakId,
  AscensionLevel,
  BarrelState,
  BossKindId,
  CombatEncounterConfig,
  FieldTuneUp,
  ModuleArchetypeId,
  ModuleItem,
  RelicId,
  RunMapNode,
  RunStats,
  StarterPlaneId,
} from '../../src/game/types';
import { rollAirframeRetrofitChoices } from '../../src/game/upgrades/airframeRetrofits';
import { rollFieldTuneUpChoices } from '../../src/game/upgrades/fieldTuneUps';
import { optimizeBarrelOrder, pickBestDraftChoice } from './barrelPolicy';
import {
  createHeadlessCanvas,
  dispatchHeadlessKey,
  installHeadlessBrowserGlobals,
} from './headlessEngine';
import { PILOT_DECISION_FRAMES, SimPilot } from './simPilot';

const FRAME = 1 / 60;
/** A fight ends as a stall when no enemy is hurt or killed for this long, or at the hard cap. */
const STALL_FRAMES = 60 * 45;
const MAX_FIGHT_FRAMES = 60 * 300;

export interface FightRecord {
  act: 1 | 2 | 3;
  nodeType: CombatEncounterConfig['nodeType'];
  bossKind?: BossKindId;
  outcome: 'clear' | 'death' | 'stall';
  /** Simulated seconds from launch to the last kill (boss loot window excluded). */
  seconds: number;
  hullLost: number;
  maxHull: number;
  damageBySource: Record<string, number>;
}

export interface CombatRunResult {
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  seed: number;
  outcome: 'victory' | 'death' | 'stall';
  fights: FightRecord[];
  scripEarned: number;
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
  modulePool?: readonly ModuleArchetypeId[];
  relicPool?: readonly RelicId[];
}

function defenseOf(r: Loadout) {
  return compileFlatDefenseProfile(r.planeId, r.relicIds, r.tweaks, r.barrel.retrofits, r.elitesSlain);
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

/** Takes the tune-up (and barrel slot) with the best estimated DPS, else a hull tweak. */
function applyBestTuneUp(r: Loadout, choices: FieldTuneUp[]): void {
  let bestBarrel: BarrelState | null = null;
  let bestDps = dpsOf(r) * 1.02;
  for (const c of choices) {
    if (c.kind !== 'slot_enchant') continue;
    for (let slot = 0; slot < r.barrel.slotCount; slot += 1) {
      if (!r.barrel.slots[slot]) continue;
      const { kind: _kind, ...enchant } = c;
      const barrel = { ...r.barrel, enchantments: { ...r.barrel.enchantments, [slot]: enchant } };
      const dps = dpsOf(r, barrel);
      if (dps > bestDps) {
        bestDps = dps;
        bestBarrel = barrel;
      }
    }
  }
  if (bestBarrel) {
    r.barrel = bestBarrel;
    return;
  }
  const tweak =
    choices.find((c) => c.id === 'reinforced_bulkhead') ?? choices.find((c) => c.kind === 'airframe_tweak');
  if (tweak?.kind !== 'airframe_tweak') return;
  r.tweaks = [...r.tweaks, tweak.id];
  if (tweak.id === 'extra_wing_clamp') {
    r.barrel = { ...r.barrel, reserveCapacity: Math.min(3, r.barrel.reserveCapacity + 1) };
  }
  r.hull = Math.min(defenseOf(r).maxHull, r.hull + (tweak.id === 'reinforced_bulkhead' ? 15 : 0));
}

/** Repairs and shops when hurt, hunts elites when healthy, otherwise takes the plain fight. */
function chooseNode(r: Loadout, options: RunMapNode[], rng: () => number): RunMapNode {
  const health = r.hull / defenseOf(r).maxHull;
  const appeal: Record<RunMapNode['type'], number> = {
    hangar: health < 0.6 ? 5 : 2,
    bazaar: r.scrip >= 40 && health < 0.7 ? 4 : r.scrip >= 80 ? 2.5 : 0,
    elite: health > 0.7 ? 3 : -1,
    sky_event: 1.5,
    skirmish: 1.5,
    boss: 0,
  };
  let best = options[0];
  let bestScore = -Infinity;
  for (const node of options) {
    const score = appeal[node.type] + rng();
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

function visitHangar(r: Loadout, rng: () => number): void {
  const def = defenseOf(r);
  if (r.hull < def.maxHull * 0.7) {
    r.hull = Math.min(def.maxHull, r.hull + Math.round(def.maxHull * getRelicHangarRepairFraction(r.relicIds)));
    return;
  }
  let best: BarrelState | null = null;
  let bestDps = dpsOf(r);
  r.barrel.slots.forEach((item, i) => {
    if (!item || item.upgraded) return;
    const slots = [...r.barrel.slots];
    slots[i] = upgradeModuleItem(item);
    const barrel = { ...r.barrel, slots };
    const dps = dpsOf(r, barrel);
    if (dps > bestDps) {
      bestDps = dps;
      best = barrel;
    }
  });
  if (best) {
    r.barrel = best;
    if (r.relicIds.includes('ace_mechanic')) r.hull = Math.min(def.maxHull, r.hull + 15);
  } else {
    applyBestTuneUp(r, rollFieldTuneUpChoices(3, r.tweaks, rng));
  }
}

function collectCombatRewards(r: Loadout, stats: RunStats, act: 1 | 2 | 3, firstNode: boolean, rng: () => number): number {
  const isElite = stats.nodeType === 'elite';
  const isBoss = stats.nodeType === 'boss';
  if (isElite) r.elitesSlain += 1;
  const base = isBoss ? 65 : isElite ? 45 : stats.nodeType === 'sky_event' ? 30 : 22;
  const scrip = stats.scripCollected + base + getRelicNodeClearScripBonus(r.relicIds, isElite);
  r.scrip += scrip;

  const maxHull = defenseOf(r).maxHull;
  const bossHeal = isBoss ? Math.round(maxHull * (r.ascension >= 2 ? 0.25 : 0.4)) : 0;
  r.hull = Math.min(
    maxHull,
    Math.max(1, stats.remainingHull) + getRelicEncounterClearHullHeal(r.relicIds) + bossHeal
  );

  if (isBoss) {
    if (act === 3) return scrip;
    r.barrel = expandBarrelSlots(r.barrel, 2);
    let best = r.barrel;
    let bestDps = -1;
    for (const c of rollAirframeRetrofitChoices(r.barrel.retrofits, 3, rng)) {
      const barrel = { ...r.barrel, retrofits: [...r.barrel.retrofits, c.id] };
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
  const choices = rollModuleDraftChoices({
    barrel: r.barrel,
    relicIds: r.relicIds,
    pool: r.modulePool,
    isFirstDraft: firstNode,
    count: 3,
    rng,
  });
  const pick = pickBestDraftChoice(r.barrel, choices, r.relicIds, spread);
  if (pick) addModule(r, pick);
  if (isElite) {
    const relic = rollRelicOffer({
      ownedRelicIds: r.relicIds,
      barrel: r.barrel,
      pool: r.relicPool,
      rng,
    });
    if (relic) addRelic(r, relic.id);
  }
  if (stats.nodeType === 'sky_event') applyBestTuneUp(r, rollFieldTuneUpChoices(3, r.tweaks, rng));
  return scrip;
}

const MOVE_KEYS = ['KeyA', 'KeyD', 'KeyW', 'KeyS'] as const;

function holdKeys(held: Set<string>, moveX: number, moveY: number): void {
  const want = [moveX < 0, moveX > 0, moveY < 0, moveY > 0];
  MOVE_KEYS.forEach((code, i) => {
    if (want[i] === held.has(code)) return;
    dispatchHeadlessKey(want[i] ? 'keydown' : 'keyup', code);
    if (want[i]) held.add(code);
    else held.delete(code);
  });
}

export function runCombatRun(planeId: StarterPlaneId, ascension: AscensionLevel, seed: number, freshChart = false): CombatRunResult {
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
  const r: Loadout = {
    ...(freshChart && {
      modulePool: getModulePool(newSave, planeId),
      relicPool: getRelicPool(newSave),
    }),
    planeId,
    ascension,
    hull: 0,
    scrip: 30,
    barrel: createStarterBarrel(planeId),
    relicIds: [plane.starterRelicId],
    tweaks: [],
    elitesSlain: 0,
  };
  r.hull = defenseOf(r).maxHull;

  const result: CombatRunResult = {
    planeId,
    ascension,
    seed,
    outcome: 'victory',
    fights: [],
    scripEarned: 0,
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
    });
    const w = engine.world;
    const pilot = new SimPilot();
    const held = new Set<string>();
    let killFrame = 0;
    let progress = 0;
    let progressFrame = 0;
    let frame = 0;
    for (; frame < MAX_FIGHT_FRAMES && !ended; frame += 1) {
      if (frame % PILOT_DECISION_FRAMES === 0) {
        const cmd = pilot.decide(w);
        holdKeys(held, cmd.moveX, cmd.moveY);
        if (cmd.dash) engine.triggerDash();
      }
      engine.step(FRAME);
      if (w.stageDamageDealt + w.kills !== progress) {
        progress = w.stageDamageDealt + w.kills;
        progressFrame = frame;
      } else if (frame - progressFrame > STALL_FRAMES) {
        break;
      }
      if (w.bossLootWindowSec > 0 && killFrame === 0) killFrame = frame + 1;
      if (!Number.isFinite(w.player.x + w.player.y + w.player.hp)) result.hadNaN = true;
    }
    holdKeys(held, 0, 0);
    for (const e of w.enemies) {
      if (!Number.isFinite(e.x + e.y + e.hp)) result.hadNaN = true;
    }
    const stats = ended as RunStats | null;
    result.fights.push({
      act: encounter.act,
      nodeType: encounter.nodeType,
      bossKind: encounter.bossKind,
      outcome: stats ? stats.outcome : 'stall',
      seconds: (killFrame || frame) / 60,
      hullLost: w.stageDamageTakenHull,
      maxHull: def.maxHull,
      damageBySource: { ...w.stageDamageTakenBySource },
    });
    return stats;
  };

  const flyRun = (): CombatRunResult['outcome'] => {
    const map = generateRunMap(seed, freshChart ? getBossPools(newSave) : {});
    let nodesCleared = 0;
    for (const act of [1, 2, 3] as const) {
      const actMap = getActMap(map, act);
      let current: string | null = null;
      for (let row = 0; row < actMap.rows; row += 1) {
        const reachable = getReachableNodeIds(actMap, current);
        const node = chooseNode(r, actMap.nodes.filter((n) => reachable.has(n.id)), rng);
        current = node.id;
        if (node.type === 'bazaar') {
          visitBazaar(r, node, rng);
        } else if (node.type === 'hangar') {
          visitHangar(r, rng);
        } else {
          const stats = fly(buildCombatEncounter(actMap, node, ascension));
          if (!stats) return 'stall';
          if (stats.outcome === 'death') return 'death';
          result.scripEarned += collectCombatRewards(r, stats, act, nodesCleared === 0, rng);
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
