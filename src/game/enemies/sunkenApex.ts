/**
 * Sunken Apex stub retained for boss handler compatibility in roguelike mode.
 */
import type { EnemyUnit } from '../engineState';
import type { EnemyBehaviorContext } from './types';

export function updateSunkenApexCustomMove(
  _e: EnemyUnit,
  _ctx: EnemyBehaviorContext,
  _dt: number,
  _angleToPlayer: number
): void {
  // Sunken Apex hijacks are not active in the 3-Act roguelike run structure.
}
