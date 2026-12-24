/**
 * Physical In-Combat Pickups (Brass Scrip Coins, Repair Rivets, Overcharge Cells).
 * Modules never drop directly on combat floors in the roguelike remix.
 */

import type { InCombatPickupKind } from '../types';

export const OVERCHARGE_CELL_DURATION_SEC = 5.0;
export const OVERCHARGE_CELL_FIRE_RATE_MULT = 1.45;
export const REPAIR_RIVET_BASE_HEAL = 10;

export function rollInCombatPickupKind(
  hullRatio: number,
  isEliteOrBoss: boolean,
  hasSalvageRivets: boolean,
  rng: () => number = Math.random
): InCombatPickupKind {
  const rivetWeight =
    (hullRatio < 0.72 ? 0.34 : 0.16) + (hasSalvageRivets ? 0.14 : 0);
  const cellWeight = isEliteOrBoss ? 0.24 : 0.14;
  const r = rng();
  if (r < rivetWeight) return 'repair_rivet';
  if (r < rivetWeight + cellWeight) return 'overcharge_cell';
  return 'scrip_coin';
}
