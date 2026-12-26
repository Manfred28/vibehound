/**
 * Ascension 6, "New Tricks": every regular cat knows one more attack that asks for a different
 * dodge than its usual one (docs/ENEMY_RULES.md). Only one trick is in the air at a time.
 */
import type { ScaledEnemyAttack } from '../enemies/scaling';
import type { EnemyBulletStyle } from '../sprites';
import type { EnemyKind, EnemyUnit } from '../world/enemyTypes';
import type { EngineWorldState } from '../world/worldTypes';

export interface TrickPoint {
  x: number;
  y: number;
  /** When it was put there, or when it goes off. Same clock as `t`. */
  at: number;
}

/** The trick in the air. What `x`, `angle`, `points` and `meter` mean is up to each trick. */
export interface TrickState {
  kind: EnemyKind;
  ownerId: number;
  /** Seconds since the warning ended; below 0 while the cat winds up. */
  t: number;
  /** The cat is done performing and fights on while its trick stays in the air. */
  free: boolean;
  done: boolean;
  x: number;
  y: number;
  angle: number;
  side: 1 | -1;
  points: TrickPoint[];
  meter: number;
  attack: ScaledEnemyAttack;
}

export interface TrickScene {
  w: EngineWorldState;
  e: EnemyUnit;
  s: TrickState;
}

export interface TrickTurn extends TrickScene {
  dt: number;
  /** True on the one frame in which `t` passes `time`. */
  hits: (time: number) => boolean;
  hurt: (mult?: number) => void;
  /** Takes a share of the full hull of every regular cat in the circle. */
  hurtCats: (x: number, y: number, radius: number, share: number) => void;
  shoot: (x: number, y: number, angle: number, speed: number, style: EnemyBulletStyle, lifetime?: number) => void;
}

export interface Trick {
  /** The cat's own colour: a trick is recognised by its shape, not by a tint. */
  color: string;
  /** Seconds of wind-up. */
  warn: number;
  /** Seconds the trick lasts after the wind-up, unless it sets `done` itself. */
  lasts: number;
  begin?: (scene: TrickScene) => void;
  step: (turn: TrickTurn) => void;
  draw: (ctx: CanvasRenderingContext2D, scene: TrickScene) => void;
}
