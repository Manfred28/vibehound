/**
 * Sky Bazaar Stock Generator (docs/MAP_ECONOMY_RULES.md).
 */

import { getBazaarMarkup } from '../ascension';
import { rollModuleDraftChoices } from '../ordnance/draftPool';
import { rollRelicOffer } from '../relics/relicOffers';
import { getRelicBazaarDiscountPct } from '../relics/relicHooks';
import type {
  AscensionLevel,
  BarrelState,
  BazaarStock,
  ModuleArchetypeId,
  RelicId,
} from '../types';

export interface GenerateBazaarOptions {
  nodeId: string;
  barrel: BarrelState;
  relicIds: readonly RelicId[];
  maxHull: number;
  modulePool?: readonly ModuleArchetypeId[];
  relicPool?: readonly RelicId[];
  ascension: AscensionLevel;
  rng?: () => number;
}

export function generateBazaarStock(opts: GenerateBazaarOptions): BazaarStock {
  const rng = opts.rng ?? Math.random;
  const discountPct = getRelicBazaarDiscountPct(opts.relicIds);
  const priceMult = ((100 - discountPct) / 100) * getBazaarMarkup(opts.ascension);

  const mods = rollModuleDraftChoices({
    barrel: opts.barrel,
    relicIds: opts.relicIds,
    pool: opts.modulePool,
    count: 3,
    rng,
  });

  const relic = rollRelicOffer({
    ownedRelicIds: opts.relicIds,
    barrel: opts.barrel,
    pool: opts.relicPool,
    modulePool: opts.modulePool,
    rng,
  });
  const repairAmount = Math.round(opts.maxHull * 0.35);
  const repairCost = Math.max(20, Math.round(40 * priceMult));

  return {
    nodeId: opts.nodeId,
    modules: mods.map((m, idx) => ({
      offerId: `baz_mod_${opts.nodeId}_${idx}`,
      module: m,
      price: Math.max(25, Math.round(m.price * priceMult)),
      purchased: false,
    })),
    relic: relic
      ? {
          offerId: `baz_rel_${opts.nodeId}`,
          relic,
          price: Math.max(45, Math.round(relic.price * priceMult)),
          purchased: false,
        }
      : null,
    repairCost,
    repairAmount,
    repairPurchased: false,
    discountPct,
  };
}
