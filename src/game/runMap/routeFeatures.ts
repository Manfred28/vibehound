/**
 * Route-level metadata for Sky Chart nodes and corridors:
 * - Skirmish Intel (reward & wave specialization for skirmish stops)
 * - Airspace Fronts (multi-stop weather corridors with risk/reward modifiers)
 * - Sky Event map labels (revealing rolled WaveModifierId on the Sky Chart)
 */

import type { AirspaceFrontId, SkirmishIntelId, WaveModifierId } from '../types';

export interface SkirmishIntelSpec {
  id: SkirmishIntelId;
  name: string;
  /** `name` for phones held sideways, where stops sit close together. */
  shortName: string;
  /** `rewardLine` for charts with no room for it. */
  shortTag: string;
  rewardLine: string;
  /** Multiplier applied to base node clear Scrip. */
  scripMult: number;
  /** Accent color for subtle map hints. */
  accentHex: string;
}

export const SKIRMISH_INTEL_SPECS: Record<SkirmishIntelId, SkirmishIntelSpec> = {
  supply_convoy: {
    id: 'supply_convoy',
    name: 'Supply Convoy',
    shortName: 'Convoy',
    shortTag: '+60% Scrip',
    rewardLine: 'Module · +60% Scrip',
    scripMult: 1.6,
    accentHex: '#F5B041',
  },
  ordnance_patrol: {
    id: 'ordnance_patrol',
    name: 'Ordnance Patrol',
    shortName: 'Patrol',
    shortTag: 'Mod / Trigger',
    rewardLine: 'Mod/Trigger + Scrip',
    scripMult: 1.0,
    accentHex: '#60A5FA',
  },
  armored_escort: {
    id: 'armored_escort',
    name: 'Armored Escort',
    shortName: 'Escort',
    shortTag: '+ Module',
    rewardLine: 'Elite · +Module Draft',
    scripMult: 1.15,
    accentHex: '#FB7185',
  },
  elemental_wing: {
    id: 'elemental_wing',
    name: 'Elemental Wing',
    shortName: 'Wing',
    shortTag: 'Elemental',
    rewardLine: 'Elemental Mod + Scrip',
    scripMult: 1.0,
    accentHex: '#38BDF8',
  },
};

export const ALL_SKIRMISH_INTEL_IDS: readonly SkirmishIntelId[] = [
  'supply_convoy',
  'ordnance_patrol',
  'armored_escort',
  'elemental_wing',
];

export interface AirspaceFrontSpec {
  id: AirspaceFrontId;
  name: string;
  shortRule: string;
  /** Multiplier applied to non-boss wave spawn timer (<1 = brisker waves). */
  spawnDelayMult: number;
  /** Multiplier applied to base node clear Scrip. */
  scripMult: number;
  /** Fraction of Max Hull repaired on combat clear in this front. */
  clearHullHealFrac: number;
  /** Whether one card in this front's draft crates arrives as a +. */
  upgradesDraftCard: boolean;
  /** Whether combat stops in this front get an extra Elite escort. */
  addsEliteEscort: boolean;
  /** Accent stroke/badge color on the Sky Chart. */
  accentHex: string;
  /** Translucent corridor band fill on the Sky Chart. */
  bandRgba: string;
}

export const AIRSPACE_FRONT_SPECS: Record<AirspaceFrontId, AirspaceFrontSpec> = {
  tailwind: {
    id: 'tailwind',
    name: 'Tailwind Corridor',
    shortRule: 'Brisk waves · +35% Scrip',
    spawnDelayMult: 0.8,
    scripMult: 1.35,
    clearHullHealFrac: 0,
    upgradesDraftCard: false,
    addsEliteEscort: false,
    accentHex: '#F5B041',
    bandRgba: 'rgba(245, 176, 65, 0.22)',
  },
  storm_front: {
    id: 'storm_front',
    name: 'Storm Front',
    shortRule: '+Elite escort · One + module per crate',
    spawnDelayMult: 0.95,
    scripMult: 1.0,
    clearHullHealFrac: 0,
    upgradesDraftCard: true,
    addsEliteEscort: true,
    accentHex: '#C084FC',
    bandRgba: 'rgba(168, 85, 247, 0.24)',
  },
  quiet_thermals: {
    id: 'quiet_thermals',
    name: 'Quiet Thermals',
    shortRule: '+10% Hull/fight · -20% Scrip',
    spawnDelayMult: 1.12,
    scripMult: 0.8,
    clearHullHealFrac: 0.1,
    upgradesDraftCard: false,
    addsEliteEscort: false,
    accentHex: '#34D399',
    bandRgba: 'rgba(52, 211, 153, 0.20)',
  },
};

export const ALL_AIRSPACE_FRONT_IDS: readonly AirspaceFrontId[] = [
  'tailwind',
  'storm_front',
  'quiet_thermals',
];

export const SKY_EVENT_MAP_COPY: Partial<
  Record<WaveModifierId, { name: string; reward: string; shortReward: string }>
> = {
  hold_the_line: { name: 'Hold the Line', reward: 'Beacon · Tune-Up', shortReward: 'Tune-Up' },
  treasure_cat: { name: 'Gilded Baron', reward: 'Catch him: Bazaar', shortReward: 'Bazaar' },
  flak_barrage: { name: 'Flak Barrage', reward: 'Flak · Tune-Up', shortReward: 'Tune-Up' },
  high_altitude_crosswind: { name: 'Crosswind', reward: 'Gale · Tune-Up', shortReward: 'Tune-Up' },
};

export function getNodeScripMultiplier(
  skirmishIntel?: SkirmishIntelId,
  airspaceFront?: AirspaceFrontId
): number {
  const intelMult = skirmishIntel ? SKIRMISH_INTEL_SPECS[skirmishIntel].scripMult : 1;
  const frontMult = airspaceFront ? AIRSPACE_FRONT_SPECS[airspaceFront].scripMult : 1;
  return intelMult * frontMult;
}
