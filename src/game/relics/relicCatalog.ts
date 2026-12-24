/**
 * 34 Roguelike Relics across 6 Buckets (docs/RELIC_RULES.md).
 * Every relic changes how you fly, Barrel-Roll, order barrel slots, trigger elements,
 * sustain flat Hull/Shield, or route the 3-Act Sky Chart.
 */

import type { RelicDef, RelicId } from '../types';

export const RELIC_CATALOG: Record<RelicId, RelicDef> = {
  // --- STARTER RELICS (4) ---
  lucky_aviator_scarf: {
    id: 'lucky_aviator_scarf',
    name: 'Lucky Aviator Scarf',
    bucket: 'starter',
    summary: 'Recover +10 Hull every time you clear a combat node.',
    accentColor: '#F59E0B',
    isStarter: true,
    price: 0,
  },
  riveted_cowling: {
    id: 'riveted_cowling',
    name: 'Riveted Cowling',
    bucket: 'starter',
    summary: 'Begin every combat with +20 flat Shield.',
    accentColor: '#EF4444',
    isStarter: true,
    price: 0,
  },
  slipstream_coil: {
    id: 'slipstream_coil',
    name: 'Slipstream Coil',
    bucket: 'starter',
    summary: 'Grazing an enemy bullet during a Barrel-Roll fires Slot 1 free (0.40s ICD).',
    accentColor: '#38BDF8',
    isStarter: true,
    price: 0,
  },
  alchemical_condenser: {
    id: 'alchemical_condenser',
    name: 'Alchemical Condenser',
    bucket: 'starter',
    summary: 'Killing a Burning or Corroded foe spreads that status to the nearest enemy.',
    accentColor: '#4ADE80',
    isStarter: true,
    price: 0,
  },

  // --- BARREL-ROLL & MOBILITY (5) ---
  afterburn_trail: {
    id: 'afterburn_trail',
    name: 'Afterburn Trail',
    bucket: 'barrel_roll',
    summary: 'Barrel-Rolling leaves a burning wake that Ignites foes and unlocks Fire Payoffs.',
    accentColor: '#FB923C',
    price: 90,
  },
  slipstream_spark: {
    id: 'slipstream_spark',
    name: 'Slipstream Spark',
    bucket: 'barrel_roll',
    summary: 'Each Barrel-Roll zaps the nearest enemy with a 26-damage lightning arc.',
    accentColor: '#7DD3FC',
    price: 85,
  },
  aerobatic_reserve: {
    id: 'aerobatic_reserve',
    name: 'Aerobatic Reserve',
    bucket: 'barrel_roll',
    summary: 'Gain +1 maximum Barrel-Roll charge.',
    accentColor: '#38BDF8',
    price: 110,
  },
  gyro_stabilizer: {
    id: 'gyro_stabilizer',
    name: 'Gyro Stabilizer',
    bucket: 'barrel_roll',
    summary: '+10% cruise speed and -15% weapon spread while banking.',
    accentColor: '#60A5FA',
    price: 85,
  },
  windshear_magnet: {
    id: 'windshear_magnet',
    name: 'Windshear Magnet',
    bucket: 'barrel_roll',
    summary: 'Greatly widens pickup magnet range for Scrip Coins, Rivets, and Overcharge Cells.',
    accentColor: '#FBBF24',
    price: 75,
  },

  // --- BARREL ORDER & TRIGGER BENDERS (8) ---
  hairpin_capacitor: {
    id: 'hairpin_capacitor',
    name: 'Hairpin Capacitor',
    bucket: 'barrel_order',
    summary: 'Gain +8% barrel fire rate for every empty slot remaining in your barrel.',
    accentColor: '#FBBF24',
    price: 95,
  },
  shrapnel_fuse: {
    id: 'shrapnel_fuse',
    name: 'Shrapnel Fuse',
    bucket: 'barrel_order',
    summary: 'All triggered payload modules deal +20% bonus damage.',
    accentColor: '#F97316',
    price: 100,
  },
  palindrome_feed: {
    id: 'palindrome_feed',
    name: 'Palindrome Feed',
    bucket: 'barrel_order',
    summary: 'Every 4th volley fires your barrel in reverse order (right-to-left).',
    accentColor: '#C084FC',
    price: 105,
  },
  first_strike_primer: {
    id: 'first_strike_primer',
    name: 'First-Strike Primer',
    bucket: 'barrel_order',
    summary: 'Your first volley in every fight fires double projectiles.',
    accentColor: '#F59E0B',
    price: 85,
  },
  brass_metronome: {
    id: 'brass_metronome',
    name: 'Brass Metronome',
    bucket: 'barrel_order',
    summary: 'Every 5th barrel volley strikes for +45% damage with a golden shockwave.',
    accentColor: '#FBBF24',
    price: 95,
  },
  deadeye_hover: {
    id: 'deadeye_hover',
    name: 'Deadeye Hover',
    bucket: 'barrel_order',
    summary: 'Hovering steadily for 0.8s grants +25% Crit Chance until you bank away.',
    accentColor: '#F43F5E',
    price: 90,
  },
  split_manifold: {
    id: 'split_manifold',
    name: 'Split Manifold',
    bucket: 'barrel_order',
    summary: 'Single-shot projectiles gain +1 extra shot with a slight spread.',
    accentColor: '#34D399',
    price: 105,
  },
  spring_loaded_breech: {
    id: 'spring_loaded_breech',
    name: 'Spring-Loaded Breech',
    bucket: 'barrel_order',
    summary: 'Scoring a Critical Hit shaves 0.15s off your Barrel-Roll cooldown.',
    accentColor: '#38BDF8',
    price: 90,
  },

  // --- ELEMENTAL & CRIT (6) ---
  thermal_shock: {
    id: 'thermal_shock',
    name: 'Thermal Shock',
    bucket: 'elemental_crit',
    summary: 'Hitting a Burning target with Cryo or Lightning triggers a 32-damage steam burst.',
    accentColor: '#FB923C',
    price: 95,
  },
  conductive_coupling: {
    id: 'conductive_coupling',
    name: 'Conductive Coupling',
    bucket: 'elemental_crit',
    summary: 'Chain lightning bounces jump to +1 additional enemy.',
    accentColor: '#7DD3FC',
    price: 95,
  },
  cryo_prism: {
    id: 'cryo_prism',
    name: 'Cryo Prism',
    bucket: 'elemental_crit',
    summary: 'Shattering a Frozen foe fires 4 frost shards outward.',
    accentColor: '#67E8F9',
    price: 95,
  },
  volatile_primer: {
    id: 'volatile_primer',
    name: 'Volatile Primer',
    bucket: 'elemental_crit',
    summary: 'Critical hits explode for 18 splash damage in a tight radius.',
    accentColor: '#F43F5E',
    price: 100,
  },
  static_siphon: {
    id: 'static_siphon',
    name: 'Static Siphon',
    bucket: 'elemental_crit',
    summary: 'Lightning crits restore +4 flat Shield (1.5s ICD).',
    accentColor: '#38BDF8',
    price: 95,
  },
  acid_reservoir: {
    id: 'acid_reservoir',
    name: 'Acid Reservoir',
    bucket: 'elemental_crit',
    summary: 'Corroded enemies take +15% extra damage from all sources.',
    accentColor: '#4ADE80',
    price: 95,
  },

  // --- SUSTAIN & BROTATO SURVIVABILITY (6) ---
  salvage_rivets: {
    id: 'salvage_rivets',
    name: 'Salvage Rivets',
    bucket: 'sustain',
    summary: 'Enemies drop Repair Rivets more often (+1 per fight cap), and each Rivet heals +4 extra Hull.',
    accentColor: '#34D399',
    price: 85,
  },
  brass_bulkhead: {
    id: 'brass_bulkhead',
    name: 'Brass Bulkhead',
    bucket: 'sustain',
    summary: 'Gain +25 Max Hull and +15 Shield at the start of every combat.',
    accentColor: '#F59E0B',
    price: 110,
  },
  gilded_plating: {
    id: 'gilded_plating',
    name: 'Gilded Plating',
    bucket: 'sustain',
    summary: 'Reduce all incoming hull damage by a flat 3 points (minimum 1).',
    accentColor: '#FBBF24',
    price: 100,
  },
  field_canteen: {
    id: 'field_canteen',
    name: 'Field Canteen',
    bucket: 'sustain',
    summary: '+15 Max Hull and Field Hangar repairs restore +15% extra Hull.',
    accentColor: '#34D399',
    price: 85,
  },
  emergency_chute: {
    id: 'emergency_chute',
    name: 'Emergency Chute',
    bucket: 'sustain',
    summary: 'Once per fight, dropping below 25% Hull grants +30 Shield and clears nearby shells.',
    accentColor: '#F43F5E',
    price: 105,
  },
  rivet_patch_kit: {
    id: 'rivet_patch_kit',
    name: 'Rivet Patch Kit',
    bucket: 'sustain',
    summary: 'Overcharge Cells last 2 seconds longer and also restore +5 Hull.',
    accentColor: '#60A5FA',
    price: 85,
  },

  // --- MAP & ECONOMY (5) ---
  barons_signet: {
    id: 'barons_signet',
    name: "Baron's Signet",
    bucket: 'map_economy',
    summary: 'All Sky Bazaar prices are discounted by 20%.',
    accentColor: '#FBBF24',
    price: 90,
  },
  scavengers_habit: {
    id: 'scavengers_habit',
    name: "Scavenger's Habit",
    bucket: 'map_economy',
    summary: 'Skipping a module draft awards +40 Brass Scrip instead of +25.',
    accentColor: '#F59E0B',
    price: 80,
  },
  ace_mechanic: {
    id: 'ace_mechanic',
    name: 'Ace Mechanic',
    bucket: 'map_economy',
    summary: 'Field Hangar upgrades also restore +15 Hull automatically.',
    accentColor: '#34D399',
    price: 100,
  },
  warrant_hunter: {
    id: 'warrant_hunter',
    name: 'Warrant Hunter',
    bucket: 'map_economy',
    summary: 'Ace Squadron Elites drop +25 extra Brass Scrip and grant +5 Max Hull on kill.',
    accentColor: '#F43F5E',
    price: 95,
  },
  golden_compass: {
    id: 'golden_compass',
    name: 'Golden Compass',
    bucket: 'map_economy',
    summary: 'Gain +12 Brass Scrip every time you clear a combat or Sky Event node.',
    accentColor: '#FBBF24',
    price: 90,
  },
};

export const NORMAL_RELIC_IDS: readonly RelicId[] = (
  Object.keys(RELIC_CATALOG) as RelicId[]
).filter((id) => !RELIC_CATALOG[id].isStarter);

export function getRelicDef(id: RelicId): RelicDef {
  return RELIC_CATALOG[id];
}

export function rollRelicOffer(
  ownedRelicIds: readonly RelicId[],
  rng: () => number = Math.random
): RelicDef | null {
  const pool = NORMAL_RELIC_IDS.filter((id) => !ownedRelicIds.includes(id));
  if (pool.length === 0) return null;
  const idx = Math.floor(rng() * pool.length);
  return RELIC_CATALOG[pool[idx]];
}
