/** What stops pay in Scrip and what modules sell for (docs/MAP_ECONOMY_RULES.md). */
import { MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import type { BarrelState, ModuleItem, RunMapNode, RunState } from '../types';
import { getModuleAt, type ModuleLocation, replaceModuleAt } from './hangar';
import { getNodeScripMultiplier } from './routeFeatures';

const STOP_PAY = { skirmish: 22, event: 30, eventMissed: 22, elite: 45, boss: 65 };

/** Act 1 has one shop and no crate worth rerolling yet, so its stops before the boss pay less. */
const ACT_1_PAY = 0.5;

const SELL_SHARE = 0.2;
const UPGRADED_SELL_MULT = 1.5;

type PaidStop = keyof typeof STOP_PAY;

/** Pay for clearing a stop, with its Skirmish Intel and Airspace Front. Coins and relics come on top. */
export function getClearScrip(
  stop: PaidStop,
  act: 1 | 2 | 3,
  node?: Pick<RunMapNode, 'skirmishIntel' | 'airspaceFront'>
): number {
  const actMult = act === 1 && stop !== 'boss' ? ACT_1_PAY : 1;
  return Math.round(
    STOP_PAY[stop] * actMult * getNodeScripMultiplier(node?.skirmishIntel, node?.airspaceFront)
  );
}

/** Never more than selling the whole crate pays, so taking a module just to sell it is no trick. */
export function getModuleSalePrice(item: ModuleItem): number {
  const share = SELL_SHARE * (item.upgraded ? UPGRADED_SELL_MULT : 1);
  return Math.round(MODULE_BLUEPRINTS[item.archetypeId].price * share);
}

/** The last module in the barrel can't be sold: the plane would have nothing to fire. */
export function canSellModule(
  barrel: BarrelState,
  location: ModuleLocation,
  index: number
): boolean {
  if (!getModuleAt(barrel, location, index)) return false;
  return location === 'reserve' || barrel.slots.filter(Boolean).length > 1;
}

export function sellModule(run: RunState, location: ModuleLocation, index: number): RunState {
  const item = getModuleAt(run.barrel, location, index);
  if (!item || !canSellModule(run.barrel, location, index)) return run;
  return {
    ...run,
    brassScrip: run.brassScrip + getModuleSalePrice(item),
    barrel: replaceModuleAt(run.barrel, location, index, null),
  };
}
