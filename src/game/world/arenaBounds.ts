/**
 * Playable arena bounds.
 */
import type { BountyMutatorId } from '../types';
import { WORLD_H, WORLD_W } from './constants';
import type { EngineWorldState } from './worldTypes';

export interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cameraZoom: number;
  kind: 'standard' | 'canyon_corridor' | 'low_ceiling' | 'crushing_depth' | 'high_altitude';
}

export const DEFAULT_ARENA_BOUNDS: ArenaBounds = {
  minX: 0,
  maxX: WORLD_W,
  minY: 0,
  maxY: WORLD_H,
  cameraZoom: 1,
  kind: 'standard',
};

export function hasActiveBountyMutator(
  world: EngineWorldState,
  mutatorId: BountyMutatorId
): boolean {
  const b = world.activeBounty;
  if (!b) return false;
  return b.contract?.mutatorId === mutatorId || b.secondaryMutatorId === mutatorId;
}

export const HIGH_ALTITUDE_ZOOM = 0.875;

const HIGH_ALTITUDE_PAD_X = Math.round((WORLD_W / HIGH_ALTITUDE_ZOOM - WORLD_W) / 2);
const HIGH_ALTITUDE_PAD_Y = Math.round((WORLD_H / HIGH_ALTITUDE_ZOOM - WORLD_H) / 2);

export function computeArenaBounds(world: EngineWorldState): ArenaBounds {
  if (hasActiveBountyMutator(world, 'canyon_corridor')) {
    return {
      minX: 320,
      maxX: WORLD_W - 320,
      minY: 0,
      maxY: WORLD_H,
      cameraZoom: 1,
      kind: 'canyon_corridor',
    };
  }
  if (hasActiveBountyMutator(world, 'low_ceiling')) {
    return {
      minX: 0,
      maxX: WORLD_W,
      minY: 148,
      maxY: WORLD_H - 148,
      cameraZoom: 1,
      kind: 'low_ceiling',
    };
  }
  if (hasActiveBountyMutator(world, 'high_altitude')) {
    return {
      minX: -HIGH_ALTITUDE_PAD_X,
      maxX: WORLD_W + HIGH_ALTITUDE_PAD_X,
      minY: -HIGH_ALTITUDE_PAD_Y,
      maxY: WORLD_H + HIGH_ALTITUDE_PAD_Y,
      cameraZoom: HIGH_ALTITUDE_ZOOM,
      kind: 'high_altitude',
    };
  }
  return { ...DEFAULT_ARENA_BOUNDS };
}
