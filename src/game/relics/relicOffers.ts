/**
 * Which relic a cache or Bazaar offers (docs/MAP_ECONOMY_RULES.md).
 * A relic that needs something is only offered when the run already has it.
 */
import { compileBarrelPlan } from '../chainCompiler';
import {
  getAllOwnedModules,
  hasAcidEnabler,
  hasFireEnabler,
  hasFrostEnabler,
} from '../ordnance/draftPool';
import type { BarrelState, RelicDef, RelicId } from '../types';
import { NORMAL_RELIC_IDS, RELIC_CATALOG } from './relicCatalog';

/** Palindrome Feed fires the barrel backwards, which ruins most barrels. */
const MIN_REVERSED_DAMAGE_SHARE = 0.9;

export function reverseBarrel(barrel: BarrelState): BarrelState {
  const last = barrel.slotCount - 1;
  return {
    ...barrel,
    slots: Array.from({ length: barrel.slotCount }, (_, i) => barrel.slots[last - i] ?? null),
    enchantments: Object.fromEntries(
      Object.entries(barrel.enchantments).map(([slot, e]) => [last - Number(slot), e])
    ),
  };
}

function survivesReversal(barrel: BarrelState, relicIds: readonly RelicId[]): boolean {
  const forward = compileBarrelPlan(barrel, relicIds).estimatedDps;
  if (forward <= 0) return false;
  const backward = compileBarrelPlan(reverseBarrel(barrel), relicIds).estimatedDps;
  return backward >= forward * MIN_REVERSED_DAMAGE_SHARE;
}

export function isRelicUsable(
  id: RelicId,
  barrel: BarrelState,
  relicIds: readonly RelicId[]
): boolean {
  const owned = getAllOwnedModules(barrel);
  const hasLightning = owned.some((m) => m.tags.includes('lightning_enabler'));
  switch (id) {
    case 'conductive_coupling':
    case 'static_siphon':
      return hasLightning;
    case 'cryo_prism':
      return hasFrostEnabler(barrel);
    case 'acid_reservoir':
      return hasAcidEnabler(barrel);
    case 'thermal_shock':
      return hasFireEnabler(barrel, relicIds) && (hasLightning || hasFrostEnabler(barrel));
    case 'shrapnel_fuse':
      return owned.some((m) => m.kind === 'trigger');
    case 'hairpin_capacitor':
      return barrel.slots.slice(0, barrel.slotCount).some((m) => m === null);
    case 'palindrome_feed':
      return survivesReversal(barrel, relicIds);
    default:
      return true;
  }
}

export function rollRelicOffer(opts: {
  ownedRelicIds: readonly RelicId[];
  barrel: BarrelState;
  /** What this run may be offered. Defaults to every relic. */
  pool?: readonly RelicId[];
  rng?: () => number;
}): RelicDef | null {
  const { ownedRelicIds, barrel, pool = NORMAL_RELIC_IDS, rng = Math.random } = opts;
  const eligible = pool.filter(
    (id) => !ownedRelicIds.includes(id) && isRelicUsable(id, barrel, ownedRelicIds)
  );
  if (eligible.length === 0) return null;
  return RELIC_CATALOG[eligible[Math.floor(rng() * eligible.length)]];
}

/** The relics an elite leaves behind: one, or a choice of two with Marked Card. */
export function rollEliteRelics(opts: Parameters<typeof rollRelicOffer>[0]): RelicDef[] {
  const first = rollRelicOffer(opts);
  if (!first) return [];
  if (!opts.ownedRelicIds.includes('marked_card')) return [first];
  const second = rollRelicOffer({ ...opts, ownedRelicIds: [...opts.ownedRelicIds, first.id] });
  return second ? [first, second] : [first];
}
