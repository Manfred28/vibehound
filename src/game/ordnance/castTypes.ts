/**
 * Types shared by the cast emitters.
 */
import type { EnemyUnit, PlayerBullet } from '../engineState';
import type { CastNode, TriggerBinding } from '../types';

export interface EmitCastOptions {
  damageScale?: number;
  /** Power of an On-Hit payload that has not fully recharged; scales its damage and its looks. */
  relayPower?: number;
  suppressTriggers?: boolean;
  isGhost?: boolean;
  singleShotOnly?: boolean;
  skipRippleQueue?: boolean;
  rootShotId?: number;
  /** The shot an Orbit Gimbal payload circles. */
  orbitCarrier?: PlayerBullet;
  /** Prevents Double-Stamped gun echoes from recursing. */
  skipDoubleStamp?: boolean;
}

/** A `CastNode` with player state (stillness, relics, aspects) and volley options already applied. */
export interface ResolvedCast {
  node: CastNode;
  originX: number;
  originY: number;
  baseAngle: number;
  ignoreEnemyId: number;
  onEnemyDeath?: (e: EnemyUnit) => void;
  /** Projectiles asked for before pool and per-archetype caps. */
  requested: number;
  totalSpreadRad: number;
  fanFloorScale: number;
  conditionalDmgMult: number;
  resolvedCritChance: number;
  effectiveCritMult: number;
  /** Empty when the cast suppresses triggers (mythic echoes). */
  effectiveTriggers: TriggerBinding[];
  /** False for echoes such as Tail Gun, which never feed a rare gun. */
  feedsLivingGuns: boolean;
  resolvedArmorShred: number;
  resolvedRootShotId: number;
  isGhost: boolean;
  relayPower: number;
  orbitCarrier: PlayerBullet | null;
}
