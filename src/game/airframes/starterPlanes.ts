/**
 * Four distinct Starter Planes (docs/META_RULES.md, docs/FLIGHT_RULES.md).
 */

import type { StarterPlaneDef, StarterPlaneId } from '../types';

export const STARTER_PLANES: Record<StarterPlaneId, StarterPlaneDef> = {
  terrier: {
    id: 'terrier',
    name: "Barnaby's Terrier",
    pilotName: 'Barnaby Hound',
    tagline: 'Balanced 1930s scout biplane with steady rivets and lucky field recovery.',
    accentColor: '#F59E0B',
    maxHull: 100,
    speedMult: 1.0,
    dashCharges: 1,
    dashCooldownSec: 0.9,
    heavyRoll: false,
    startingModules: ['twin_barrel', 'rivet_bolt'],
    starterRelicId: 'lucky_aviator_scarf',
  },
  broadhead: {
    id: 'broadhead',
    name: 'Iron Broadhead',
    pilotName: 'Sgt. Bruiser',
    tagline: 'Heavy-plated flak gunship whose Heavy Roll clears up to 3 nearby enemy shells.',
    accentColor: '#EF4444',
    maxHull: 120,
    speedMult: 0.94,
    dashCharges: 1,
    dashCooldownSec: 1.5,
    heavyRoll: true,
    startingModules: ['heavy_brass', 'flak_canister'],
    starterRelicId: 'riveted_cowling',
  },
  swift: {
    id: 'swift',
    name: 'Tesla Swift',
    pilotName: 'Pippa Spark',
    tagline: 'Double-dash lightning interceptor that auto-fires Slot 1 on Slipstream grazes.',
    accentColor: '#38BDF8',
    maxHull: 80,
    speedMult: 1.14,
    dashCharges: 2,
    dashCooldownSec: 0.75,
    heavyRoll: false,
    startingModules: ['deadeye_lens', 'arc_spark'],
    starterRelicId: 'slipstream_coil',
  },
  moth: {
    id: 'moth',
    name: "Alchemist's Moth",
    pilotName: 'Dr. Mottle',
    tagline: 'Corrosive chemical courier that spreads Burn and Acid to nearby foes on kill.',
    accentColor: '#4ADE80',
    maxHull: 95,
    speedMult: 1.04,
    dashCharges: 1,
    dashCooldownSec: 0.88,
    heavyRoll: false,
    startingModules: ['rapid_breech', 'vitriol_ampoule'],
    starterRelicId: 'alchemical_condenser',
    unlockRequirementText: "Restore House Call on Buster's Chart after beating Lord Purrdition.",
  },
};

export const LAUNCH_STARTER_PLANE_IDS: readonly StarterPlaneId[] = [
  'terrier',
  'broadhead',
  'swift',
];

export const ALL_STARTER_PLANE_IDS: readonly StarterPlaneId[] = [
  'terrier',
  'broadhead',
  'swift',
  'moth',
];

export function getStarterPlane(id: StarterPlaneId): StarterPlaneDef {
  return STARTER_PLANES[id] ?? STARTER_PLANES.terrier;
}
