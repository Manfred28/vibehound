/**
 * Tier 2 Upgrades: Field Tune-Ups (Slot Enchantments + Airframe Tweaks)
 * earned from Sky Events and Field Hangars (docs/UPGRADE_RULES.md).
 */

import { sampleWithoutRepeats } from '../random';
import type {
  AirframeTweakId,
  FieldTuneUp,
  SlotEnchantment,
  SlotEnchantmentId,
} from '../types';

export const SLOT_ENCHANTMENTS: Record<SlotEnchantmentId, SlotEnchantment> = {
  overbored_rifling: {
    id: 'overbored_rifling',
    name: 'Overbored Rifling',
    shortTag: '+25% DMG',
    description: 'The module in this barrel slot deals +25% damage.',
    accentColor: '#F59E0B',
  },
  frictionless_relay: {
    id: 'frictionless_relay',
    name: 'Frictionless Relay',
    shortTag: 'NO DRAG',
    description: 'A trigger in this slot fires the next gun at full power, never less than 100%.',
    accentColor: '#38BDF8',
  },
  hair_trigger_pin: {
    id: 'hair_trigger_pin',
    name: 'Hair-Trigger Pin',
    shortTag: '+18% RATE',
    description: 'A gun in this slot fires 18% faster.',
    accentColor: '#FBBF24',
  },
  phosphor_sleeve: {
    id: 'phosphor_sleeve',
    name: 'Phosphor Sleeve',
    shortTag: 'IGNITE',
    description: 'A gun in this slot Ignites foes. Modules that need fire can now turn up.',
    accentColor: '#FB923C',
  },
  twin_pin_clamp: {
    id: 'twin_pin_clamp',
    name: 'Twin-Pin Clamp',
    shortTag: '+1 PROJ',
    description: 'A gun in this slot fires +1 shot.',
    accentColor: '#34D399',
  },
  stabilizer_fins: {
    id: 'stabilizer_fins',
    name: 'Stabilizer Fins',
    shortTag: 'TIGHT AIM',
    description: 'Shots from this slot spread 30% less and fly 20% faster.',
    accentColor: '#60A5FA',
  },
};

export const AIRFRAME_TWEAKS: Record<
  AirframeTweakId,
  Extract<FieldTuneUp, { kind: 'airframe_tweak' }>
> = {
  reinforced_bulkhead: {
    kind: 'airframe_tweak',
    id: 'reinforced_bulkhead',
    name: 'Reinforced Bulkhead',
    shortTag: '+15 HULL',
    description: '+15 Max Hull, and heals 15 Hull now.',
    accentColor: '#34D399',
  },
  trimmed_ailerons: {
    kind: 'airframe_tweak',
    id: 'trimmed_ailerons',
    name: 'Quick Wings',
    shortTag: '-0.15s DASH',
    description: 'Your Barrel-Roll is ready 0.15s sooner.',
    accentColor: '#38BDF8',
  },
  tightened_choke: {
    kind: 'airframe_tweak',
    id: 'tightened_choke',
    name: 'Tightened Choke',
    shortTag: '-10% SPREAD',
    description: 'All your shots spread 10% less.',
    accentColor: '#FBBF24',
  },
  extra_wing_clamp: {
    kind: 'airframe_tweak',
    id: 'extra_wing_clamp',
    name: 'Extra Wing Clamp',
    shortTag: '+1 RESERVE',
    description: 'Your Wing Reserve holds 1 more module.',
    accentColor: '#C084FC',
  },
};

export const ALL_FIELD_TUNE_UPS: readonly FieldTuneUp[] = [
  ...Object.values(SLOT_ENCHANTMENTS).map(
    (e): FieldTuneUp => ({ kind: 'slot_enchant', ...e })
  ),
  ...Object.values(AIRFRAME_TWEAKS),
];

/** Tweaks a run can only take once. */
const SINGLE_TWEAKS: readonly AirframeTweakId[] = ['extra_wing_clamp', 'tightened_choke'];

export function rollFieldTuneUpChoices(
  count: number,
  ownedTweaks: readonly AirframeTweakId[],
  rng: () => number = Math.random
): FieldTuneUp[] {
  const pool = ALL_FIELD_TUNE_UPS.filter(
    (t) => t.kind !== 'airframe_tweak' || !SINGLE_TWEAKS.includes(t.id) || !ownedTweaks.includes(t.id)
  );
  return sampleWithoutRepeats(pool, count, rng);
}
