/**
 * Tier 3 Upgrades: Boss-Only Structural Airframe Retrofits (docs/UPGRADE_RULES.md).
 */

import { sampleWithoutRepeats } from '../random';
import type { AirframeRetrofitDef, RetrofitId } from '../types';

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
};

export const ALL_RETROFIT_IDS: readonly RetrofitId[] = Object.keys(
  AIRFRAME_RETROFITS
) as RetrofitId[];

export const RETROFIT_CHOICES = 3;

export function rollAirframeRetrofitChoices(
  ownedRetrofits: readonly RetrofitId[],
  count = RETROFIT_CHOICES,
  rng: () => number = Math.random
): AirframeRetrofitDef[] {
  const available = ALL_RETROFIT_IDS.filter(
    (id) => !ownedRetrofits.includes(id)
  ).map((id) => AIRFRAME_RETROFITS[id]);
  return sampleWithoutRepeats(available, count, rng);
}
