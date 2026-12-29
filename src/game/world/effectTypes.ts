/**
 * Transient visual effects: arcs, blast rings, particles, floating text, dying unit follow-through, and clouds.
 */
import type { EnemyKind } from './enemyTypes';

export interface ArcBolt {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  maxAge: number;
  overcharged: boolean;
  seed: number;
  color?: string;
}

export type BlastRingShape =
  | 'circle'
  | 'hex'
  | 'acid'
  | 'clap'
  | 'flak'
  | 'napalm'
  | 'mine'
  | 'vortex'
  | 'magma'
  | 'siren';

export interface BlastRing {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
  isFriendly: boolean;
  shape: BlastRingShape;
  /** 0 to 1; weak On-Hit payloads leave fainter rings. */
  strength: number;
}

export type ParticleShape =
  | 'dot'
  | 'spark'
  | 'smoke'
  | 'feather'
  | 'shard'
  | 'coin'
  | 'web'
  | 'ice_crystal'
  | 'acid_bubble';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
  drag: number;
  shape: ParticleShape;
  angle: number;
  spin: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface DyingUnitFx {
  active: boolean;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  isBoss: boolean;
  isMiniboss: boolean;
  isElite: boolean;
  age: number;
  anticipationSec: number;
  maxAge: number;
  spin: number;
  popped: boolean;
  smokeAccum: number;
}

export interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
  warm: boolean;
}
