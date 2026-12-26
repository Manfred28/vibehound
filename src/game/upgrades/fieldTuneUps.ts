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
    description: 'The module in this barrel slot deals +25% base damage.',
    accentColor: '#F59E0B',
  },
  frictionless_relay: {
    id: 'frictionless_relay',
    name: 'Frictionless Relay',
    shortTag: 'NO DRAG',
    description: 'Triggers in this slot fire payloads at full 100% power with no relay drag.',
    accentColor: '#38BDF8',
  },
  hair_trigger_pin: {
    id: 'hair_trigger_pin',
    name: 'Hair-Trigger Pin',
    shortTag: '+18% RATE',
    description: 'Volleys originating from this slot fire 18% faster.',
    accentColor: '#FBBF24',
  },
  phosphor_sleeve: {
    id: 'phosphor_sleeve',
    name: 'Phosphor Sleeve',
    shortTag: 'IGNITE',
    description: 'Projectiles fired from this slot Ignite targets and unlock Fire Payoffs.',
    accentColor: '#FB923C',
  },
  twin_pin_clamp: {
    id: 'twin_pin_clamp',
    name: 'Twin-Pin Clamp',
    shortTag: '+1 PROJ',
    description: 'Adds +1 extra projectile to the weapon fired from this slot.',
    accentColor: '#34D399',
  },
  stabilizer_fins: {
    id: 'stabilizer_fins',
    name: 'Stabilizer Fins',
    shortTag: 'TIGHT AIM',
    description: 'Tightens spread by 30% and boosts muzzle velocity by 20% in this slot.',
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
    description: 'Permanently increase Max Hull by +15 and heal +15 Hull immediately.',
    accentColor: '#34D399',
  },
  trimmed_ailerons: {
    kind: 'airframe_tweak',
    id: 'trimmed_ailerons',
    name: 'Trimmed Ailerons',
    shortTag: '-0.15s DASH',
    description: 'Reduce Barrel-Roll cooldown by 0.15 seconds.',
    accentColor: '#38BDF8',
  },
  tightened_choke: {
    kind: 'airframe_tweak',
    id: 'tightened_choke',
    name: 'Tightened Choke',
    shortTag: '-20% SPREAD',
    description: 'Tighten weapon spread across your entire barrel by 20%.',
    accentColor: '#FBBF24',
  },
  extra_wing_clamp: {
    kind: 'airframe_tweak',
    id: 'extra_wing_clamp',
    name: 'Extra Wing Clamp',
    shortTag: '+1 RESERVE',
    description: 'Expand your Wing Reserve from 2 slots to 3 slots.',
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
