/**
 * Which relic a cache or Bazaar offers (docs/MAP_ECONOMY_RULES.md).
 * An ace's only relic always works with what the run has. Where there is something else to take,
 * an elemental relic may come before its element.
 */
import { compileBarrelPlan } from '../chainCompiler';
import {
  getAllOwnedModules,
  hasAcidEnabler,
  hasFireEnabler,
  hasFrostEnabler,
  poolHasTag,
} from '../ordnance/draftPool';
import { getActMap } from '../runMap/mapGenerator';
import type { BarrelState, ModuleArchetypeId, RelicDef, RelicId, RunState } from '../types';
import { getBossRelic, NORMAL_RELIC_IDS, RELIC_CATALOG } from './relicCatalog';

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
    case 'lone_wolf': {
      const active = barrel.slots.slice(0, barrel.slotCount);
      const gunIndices = active
        .map((m, idx) => (m?.kind === 'projectile' ? idx : -1))
        .filter((idx) => idx >= 0);
      if (gunIndices.length !== 1) return false;
      const gunIdx = gunIndices[0];
      return active
        .slice(0, gunIdx)
        .some((m) => m && (m.kind === 'modifier' || m.kind === 'multicast'));
    }
    default:
      return true;
  }
}

/** Whether an elemental relic would work with modules this run may still find. */
function isRelicReachable(
  id: RelicId,
  barrel: BarrelState,
  relicIds: readonly RelicId[],
  modulePool: readonly ModuleArchetypeId[]
): boolean {
  const canHave = {
    fire: hasFireEnabler(barrel, relicIds) || poolHasTag(modulePool, 'fire_enabler'),
    frost: hasFrostEnabler(barrel) || poolHasTag(modulePool, 'frost_enabler'),
    acid: hasAcidEnabler(barrel) || poolHasTag(modulePool, 'acid_enabler'),
    lightning: poolHasTag(modulePool, 'lightning_enabler'),
  };
  switch (id) {
    case 'conductive_coupling':
    case 'static_siphon':
      return canHave.lightning;
    case 'cryo_prism':
      return canHave.frost;
    case 'acid_reservoir':
      return canHave.acid;
    case 'thermal_shock':
      return canHave.fire && (canHave.lightning || canHave.frost);
    default:
      return false;
  }
}

export function rollRelicOffer(opts: {
  ownedRelicIds: readonly RelicId[];
  barrel: BarrelState;
  /** What this run may be offered. Defaults to every relic. */
  pool?: readonly RelicId[];
  /** Set to also offer elemental relics whose element is only in this pool so far. */
  modulePool?: readonly ModuleArchetypeId[];
  rng?: () => number;
}): RelicDef | null {
  const { ownedRelicIds, barrel, pool = NORMAL_RELIC_IDS, modulePool, rng = Math.random } = opts;
  const eligible = pool.filter(
    (id) =>
      !ownedRelicIds.includes(id) &&
      (isRelicUsable(id, barrel, ownedRelicIds) ||
        (modulePool !== undefined && isRelicReachable(id, barrel, ownedRelicIds, modulePool)))
  );
  if (eligible.length === 0) return null;
  return RELIC_CATALOG[eligible[Math.floor(rng() * eligible.length)]];
}

/** The relic only this act's boss has, or null once the run owns it. */
export function getActBossRelic(
  run: Pick<RunState, 'map' | 'act' | 'relicIds' | 'finalBossRelicOut'>
): RelicDef | null {
  // Beating the Act 3 boss ends the run, so that relic comes from an ace instead.
  if (run.act === 3 && !run.finalBossRelicOut) return null;
  const relic = getBossRelic(getActMap(run.map, run.act).bossKind);
  return run.relicIds.includes(relic.id) ? null : relic;
}

/**
 * The relics an elite leaves behind: one, or a choice of two with Marked Card. An ace that
 * carries the boss's relic drops that one first.
 */
export function rollEliteRelics(
  opts: Parameters<typeof rollRelicOffer>[0] & { bossRelic?: RelicDef | null }
): RelicDef[] {
  const first = opts.bossRelic ?? rollRelicOffer({ ...opts, modulePool: undefined });
  if (!first) return [];
  if (!opts.ownedRelicIds.includes('marked_card')) return [first];
  const second = rollRelicOffer({ ...opts, ownedRelicIds: [...opts.ownedRelicIds, first.id] });
  return second ? [first, second] : [first];
}
