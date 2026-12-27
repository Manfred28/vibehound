/**
 * Field Hangar rules (docs/UPGRADE_RULES.md). Repair is always there; two of the other
 * stations are drawn at random on each visit, and the player does one job.
 */
import {
  getAllOwnedModules,
  getEligibleDraftArchetypeIds,
} from '../ordnance/draftPool';
import {
  ALL_MODULE_ARCHETYPE_IDS,
  createModuleItem,
  MODULE_BLUEPRINTS,
} from '../ordnance/moduleCatalog';
import { sampleWithoutRepeats } from '../random';
import type {
  BarrelState,
  HangarStationId,
  ModuleArchetypeId,
  ModuleItem,
  RunState,
} from '../types';
import { rollFieldTuneUpChoices } from '../upgrades/fieldTuneUps';

const RANDOM_STATIONS_PER_VISIT = 2;
const TRADE_IN_CHOICES = 3;

export type ModuleLocation = 'slot' | 'reserve';

export type HangarVisit = Pick<
  RunState,
  'hangarStations' | 'hangarTuneUpChoices' | 'hangarTradeOrder'
>;

type HangarRun = Pick<RunState, 'barrel' | 'relicIds' | 'airframeTweaks'> & {
  modulePool?: readonly ModuleArchetypeId[];
};

export const NO_HANGAR_VISIT: HangarVisit = {
  hangarStations: [],
  hangarTuneUpChoices: [],
  hangarTradeOrder: [],
};

export function getModuleAt(
  barrel: BarrelState,
  location: ModuleLocation,
  index: number
): ModuleItem | null {
  return (location === 'slot' ? barrel.slots[index] : barrel.reserve[index]) ?? null;
}

export function replaceModuleAt(
  barrel: BarrelState,
  location: ModuleLocation,
  index: number,
  item: ModuleItem | null
): BarrelState {
  if (location === 'slot') {
    return { ...barrel, slots: barrel.slots.map((m, i) => (i === index ? item : m)) };
  }
  return {
    ...barrel,
    reserve: barrel.reserve.flatMap((m, i) => (i !== index ? [m] : item ? [item] : [])),
  };
}

/**
 * Up to 3 modules of the same kind that this module can be swapped for. The order is fixed
 * for the visit, so looking at another module and coming back does not reroll them.
 */
export function getTradeInOffers(
  run: Pick<RunState, 'barrel' | 'relicIds'>,
  tradeOrder: readonly ModuleArchetypeId[],
  location: ModuleLocation,
  index: number
): ModuleArchetypeId[] {
  const item = getModuleAt(run.barrel, location, index);
  if (!item) return [];
  const owned = new Set(getAllOwnedModules(run.barrel).map((m) => m.archetypeId));
  // Judged without the traded module, so a trigger needs two other projectiles.
  const rest = replaceModuleAt(run.barrel, location, index, null);
  return getEligibleDraftArchetypeIds(rest, run.relicIds, tradeOrder)
    .filter((id) => !owned.has(id) && MODULE_BLUEPRINTS[id].kind === item.kind)
    .slice(0, TRADE_IN_CHOICES);
}

/** Swaps a module in place. The new one keeps the old one's +. */
export function tradeInModule(
  barrel: BarrelState,
  location: ModuleLocation,
  index: number,
  archetypeId: ModuleArchetypeId
): BarrelState {
  const item = getModuleAt(barrel, location, index);
  if (!item) return barrel;
  return replaceModuleAt(barrel, location, index, createModuleItem(archetypeId, item.upgraded));
}

function findRetrofitCollarAt(barrel: BarrelState, slotIdx: number): [string, number] | null {
  const slots = barrel.retrofitSlots ?? {};
  for (const [id, idx] of Object.entries(slots)) {
    if (idx === slotIdx) return [id, idx];
  }
  return null;
}

/** Chambers a fitted tune-up or retrofit collar can move to. */
export function canMoveTuneUpTo(barrel: BarrelState, from: number, to: number): boolean {
  const moving = barrel.enchantments[from];
  const movingCollar = findRetrofitCollarAt(barrel, from);
  if (!moving && !movingCollar) return false;
  if (from === to || to < 0 || to >= barrel.slotCount) return false;
  if (moving && !movingCollar && barrel.enchantments[to]?.id === moving.id) return false;
  return true;
}

/** Moves a tune-up and/or gold retrofit collar. If the target chamber has one too, they trade places. */
export function moveTuneUp(barrel: BarrelState, from: number, to: number): BarrelState {
  if (!canMoveTuneUpTo(barrel, from, to)) return barrel;
  const { [from]: moving, [to]: displaced, ...others } = barrel.enchantments;
  const nextEnchantments = moving || displaced
    ? {
        ...others,
        ...(moving ? { [to]: moving } : {}),
        ...(displaced ? { [from]: displaced } : {}),
      }
    : barrel.enchantments;

  const nextRetrofitSlots = { ...(barrel.retrofitSlots ?? {}) };
  const fromCollar = findRetrofitCollarAt(barrel, from);
  const toCollar = findRetrofitCollarAt(barrel, to);
  if (fromCollar) nextRetrofitSlots[fromCollar[0] as keyof typeof nextRetrofitSlots] = to;
  if (toCollar) nextRetrofitSlots[toCollar[0] as keyof typeof nextRetrofitSlots] = from;

  return {
    ...barrel,
    enchantments: nextEnchantments,
    retrofitSlots: nextRetrofitSlots,
  };
}

function getPossibleStations(
  run: HangarRun,
  tradeOrder: readonly ModuleArchetypeId[]
): HangarStationId[] {
  const { barrel } = run;
  const possible: HangarStationId[] = [];
  if (getAllOwnedModules(barrel).some((m) => !m.upgraded)) possible.push('forge');
  const canTrade =
    barrel.slots.some((_, i) => getTradeInOffers(run, tradeOrder, 'slot', i).length > 0) ||
    barrel.reserve.some((_, i) => getTradeInOffers(run, tradeOrder, 'reserve', i).length > 0);
  if (canTrade) possible.push('trade_in');
  // New tune-ups only while no chamber has one (or a movable gold collar).
  const hasMovable =
    Object.keys(barrel.enchantments).length > 0 ||
    Object.keys(barrel.retrofitSlots ?? {}).length > 0;
  possible.push(hasMovable ? 'move_tune_up' : 'tune_up');
  return possible;
}

export function rollHangarVisit(run: HangarRun, rng: () => number = Math.random): HangarVisit {
  const pool = run.modulePool ?? ALL_MODULE_ARCHETYPE_IDS;
  const hangarTradeOrder = sampleWithoutRepeats(pool, pool.length, rng);
  const possible = getPossibleStations(run, hangarTradeOrder);
  const drawn = sampleWithoutRepeats(possible, RANDOM_STATIONS_PER_VISIT, rng);
  return {
    hangarStations: possible.filter((s) => drawn.includes(s)),
    hangarTuneUpChoices: drawn.includes('tune_up')
      ? rollFieldTuneUpChoices(3, run.airframeTweaks, rng)
      : [],
    hangarTradeOrder,
  };
}
