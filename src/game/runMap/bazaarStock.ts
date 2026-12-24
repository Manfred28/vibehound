/**
 * Sky Bazaar Stock Generator (docs/MAP_ECONOMY_RULES.md).
 */

import { rollModuleDraftChoices } from '../ordnance/draftPool';
import { rollRelicOffer } from '../relics/relicCatalog';
import { getRelicBazaarDiscountPct } from '../relics/relicHooks';
import type {
  AscensionLevel,
  BarrelState,
  BazaarStock,
  RelicId,
} from '../types';

export interface GenerateBazaarOptions {
  nodeId: string;
  barrel: BarrelState;
  relicIds: readonly RelicId[];
  maxHull: number;
  includePack1: boolean;
  ascension: AscensionLevel;
  rng?: () => number;
}

export function generateBazaarStock(opts: GenerateBazaarOptions): BazaarStock {
  const rng = opts.rng ?? Math.random;
  const discountPct = getRelicBazaarDiscountPct(opts.relicIds);
  const ascMarkup = opts.ascension >= 4 ? 1.15 : 1.0;
  const priceMult = ((100 - discountPct) / 100) * ascMarkup;

  const mods = rollModuleDraftChoices({
    barrel: opts.barrel,
    relicIds: opts.relicIds,
    includePack1: opts.includePack1,
    count: 3,
    rng,
  });

  const relic = rollRelicOffer(opts.relicIds, rng);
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
