/**
 * Tier 3 Upgrades: Boss-Only Structural Airframe Retrofits (docs/UPGRADE_RULES.md).
 */

import { isLinkModule } from '../ordnance/gunFit';
import { sampleWithoutRepeats } from '../random';
import type { AirframeRetrofitDef, BarrelState, RetrofitId } from '../types';

export const AIRFRAME_RETROFITS: Record<RetrofitId, AirframeRetrofitDef> = {
  looping_feed: {
    id: 'looping_feed',
    name: 'Looping Feed',
    shortTag: 'WRAP MODS',
    description: 'Trailing Modifiers and Multicasts at the end of the barrel wrap onto Slot 1.',
    accentColor: '#F59E0B',
  },
  twin_breech_split: {
    id: 'twin_breech_split',
    name: 'Twin Breech Split',
    shortTag: 'DUAL CAST',
    description: 'Cuts your barrel into two, A and B. Both fire at the same time, each running only its own modules.',
    accentColor: '#38BDF8',
  },
  welded_free_relay: {
    id: 'welded_free_relay',
    name: 'Welded Free Relay',
    shortTag: 'S2 → S3 LINK',
    description: 'Slot 2 automatically triggers Slot 3 on hit without needing a Trigger module. Rapid hits fire it weaker until it recharges.',
    accentColor: '#34D399',
  },
  overclocked_barrel: {
    id: 'overclocked_barrel',
    name: 'Overclocked Barrel',
    shortTag: '+25% RATE / -15 HP',
    description: 'Boost global barrel fire rate by +25%, at the cost of -15 Max Hull.',
    accentColor: '#F43F5E',
  },
  capacitor_breech: {
    id: 'capacitor_breech',
    name: 'Capacitor Breech',
    shortTag: '3RD CRIT +35%',
    description: 'Every 3rd barrel volley gains +35% Critical Hit Chance.',
    accentColor: '#FBBF24',
  },
  echo_breech: {
    id: 'echo_breech',
    name: 'Echo Breech',
    shortTag: '3RD ECHO S1',
    description: 'Every 3rd volley echoes Slot 1 a second time at 65% power with full modifiers.',
    accentColor: '#C084FC',
  },
  master_chamber: {
    id: 'master_chamber',
    name: 'Master Chamber',
    shortTag: 'S1 MOD → ALL',
    description: 'A Modifier in Slot 1 boosts every Projectile in its barrel, not just the next one.',
    accentColor: '#2DD4BF',
  },
  wing_guns: {
    id: 'wing_guns',
    name: 'Wing Guns',
    shortTag: 'POUCHES FIRE',
    description: 'Every 3rd volley also fires each Projectile in your Wing Reserve.',
    accentColor: '#A3E635',
  },
  tail_gun: {
    id: 'tail_gun',
    name: 'Tail Gun',
    shortTag: 'FIRES BACK',
    description: 'Every volley also fires behind you at 50% power, without setting off Triggers.',
    accentColor: '#FB7185',
  },
  long_breech: {
    id: 'long_breech',
    name: 'Long Breech',
    shortTag: '+40% DMG / -20% RATE',
    description: 'Every shot deals +40% damage, but the barrel fires 20% slower.',
    accentColor: '#F97316',
  },
  full_salvo: {
    id: 'full_salvo',
    name: 'Full Salvo',
    shortTag: 'ALL FIRE TOGETHER',
    description:
      'All guns that take turns fire together (reload is the longest +25%). With no triggers in the barrel, +20% damage.',
    accentColor: '#FACC15',
  },
  forked_trigger: {
    id: 'forked_trigger',
    name: 'Forked Trigger',
    shortTag: 'TRIGGERS FAN OUT',
    description:
      'Every trigger fires all guns up to the next trigger at 75% power each. Single-gun links stay at full power.',
    accentColor: '#38BDF8',
  },
  clockwork_wingman: {
    id: 'clockwork_wingman',
    name: 'Clockwork Wingman',
    shortTag: 'DRONE GUN (SLOT)',
    description:
      'The chosen gun, its mods and what it triggers move to an autonomous drone firing at 80% power (min 0.35s reload).',
    accentColor: '#F59E0B',
    slotBased: true,
  },
  sympathetic_breech: {
    id: 'sympathetic_breech',
    name: 'Sympathetic Breech',
    shortTag: 'INHERIT MODS',
    description:
      'A linked gun inherits the modifiers of the gun before it (full pierce, bounce, homing, elements; half damage and crit).',
    accentColor: '#A78BFA',
  },
  two_way_manifold: {
    id: 'two_way_manifold',
    name: 'Two-Way Manifold',
    shortTag: 'MODS BOTH WAYS',
    description:
      'Modifiers also work for the gun before them (60% of damage bonuses; no multicasts or link cards).',
    accentColor: '#2DD4BF',
  },
  wing_rack: {
    id: 'wing_rack',
    name: 'Wing Rack',
    shortTag: 'RESERVE MODS',
    description:
      'Modifiers and multicasts in the Wing Reserve boost every first gun of a chain at half strength (full elements). At most +1 shot, for 25% less damage.',
    accentColor: '#A3E635',
  },
  prismatic_chamber: {
    id: 'prismatic_chamber',
    name: 'Prismatic Chamber',
    shortTag: 'CYCLE ELEMENT (SLOT)',
    description:
      'The gun here cycles fire, frost, acid and lightning each volley. Its shots deal 30% less damage. Unlocks all elemental payoffs.',
    accentColor: '#F472B6',
    slotBased: true,
  },
  double_stamped: {
    id: 'double_stamped',
    name: 'Double-Stamped',
    shortTag: 'SLOT COUNTS TWICE',
    description:
      'Whatever is in this chamber counts twice: guns and triggers echo at 45%, mods and multicasts add 40% of themselves (link cards once).',
    accentColor: '#FDE047',
    slotBased: true,
  },
  roll_dump: {
    id: 'roll_dump',
    name: 'Roll-Dump',
    shortTag: 'ROLL FIRES ALL',
    description:
      'The barrel fires 35% slower. Every Barrel-Roll fires the entire barrel at once (min 0.6s between rolls and dumps).',
    accentColor: '#FB923C',
  },
  pinball_breech: {
    id: 'pinball_breech',
    name: 'Pinball Breech',
    shortTag: '+2 BOUNCE / +10% PER',
    description:
      'Every shot gains +2 bounces and +10% damage per bounce (up to 3), 20% slower, 12° wider, 40% longer flight.',
    accentColor: '#F43F5E',
  },
};

export const ALL_RETROFIT_IDS: readonly RetrofitId[] = Object.keys(
  AIRFRAME_RETROFITS
) as RetrofitId[];

export const RETROFIT_CHOICES = 3;

function countBarrelChains(barrel: BarrelState): { chains: number; triggers: number } {
  let chains = 0;
  let triggers = 0;
  let afterTrigger = false;
  for (let i = 0; i < barrel.slotCount; i += 1) {
    const m = barrel.slots[i];
    if (!m) continue;
    if (m.kind === 'trigger') {
      triggers += 1;
      afterTrigger = true;
    } else if (m.kind === 'projectile') {
      if (!afterTrigger) chains += 1;
      afterTrigger = false;
    }
  }
  return { chains, triggers };
}

/** Whether a retrofit is eligible to be offered for this barrel and existing retrofits. */
export function isRetrofitEligible(
  id: RetrofitId,
  ownedRetrofits: readonly RetrofitId[],
  barrel?: BarrelState
): boolean {
  if (ownedRetrofits.includes(id)) return false;
  if (id === 'full_salvo' && ownedRetrofits.includes('twin_breech_split')) return false;
  if (id === 'twin_breech_split' && ownedRetrofits.includes('full_salvo')) return false;
  if (id === 'two_way_manifold' && ownedRetrofits.includes('master_chamber')) return false;
  if (id === 'master_chamber' && ownedRetrofits.includes('two_way_manifold')) return false;
  if (!barrel) return true;
  const { chains, triggers } = countBarrelChains(barrel);
  if (id === 'full_salvo' && chains < 2) return false;
  if (id === 'clockwork_wingman' && chains < 2) return false;
  if (id === 'forked_trigger' && triggers === 0) return false;
  if (id === 'sympathetic_breech' && triggers === 0) return false;
  if (
    id === 'wing_rack' &&
    !barrel.reserve.some((m) => m.kind === 'modifier' || m.kind === 'multicast')
  ) {
    return false;
  }
  return true;
}

/** Chambers a slot-based retrofit does something in. */
export function canFitRetrofitAt(id: RetrofitId, barrel: BarrelState, slot: number): boolean {
  const item = barrel.slots[slot];
  if (!item) return false;
  if (id === 'double_stamped') return !isLinkModule(item.archetypeId);
  return item.kind === 'projectile';
}

/** The chamber a slot-based retrofit goes to when nobody picked one: the last gun, or the first module. */
export function pickDefaultRetrofitSlot(id: RetrofitId, barrel: BarrelState): number {
  const fitting = barrel.slots.flatMap((_, i) => (canFitRetrofitAt(id, barrel, i) ? [i] : []));
  return (id === 'double_stamped' ? fitting[0] : fitting[fitting.length - 1]) ?? 0;
}

/** The barrel with the retrofit bolted on. `slot` only matters for the slot-based ones. */
export function fitRetrofit(barrel: BarrelState, id: RetrofitId, slot: number): BarrelState {
  if (barrel.retrofits.includes(id)) return barrel;
  return {
    ...barrel,
    retrofits: [...barrel.retrofits, id],
    ...(AIRFRAME_RETROFITS[id].slotBased
      ? { retrofitSlots: { ...barrel.retrofitSlots, [id]: slot } }
      : {}),
  };
}

export function rollAirframeRetrofitChoices(
  ownedRetrofits: readonly RetrofitId[],
  count = RETROFIT_CHOICES,
  rng: () => number = Math.random,
  barrel?: BarrelState
): AirframeRetrofitDef[] {
  const available = ALL_RETROFIT_IDS.filter((id) =>
    isRetrofitEligible(id, ownedRetrofits, barrel)
  ).map((id) => AIRFRAME_RETROFITS[id]);
  return sampleWithoutRepeats(available, count, rng);
}
