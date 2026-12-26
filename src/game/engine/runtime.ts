/**
 * Shared runtime state for the Winghound roguelike engine systems.
 */
import type { BiomeActConfig } from '../biomes';
import type { EnemyBehaviorContext } from '../enemyRegistry';
import type { EnemyUnit, EngineCallbacks, EngineWorldState } from '../engineState';
import type { InputController } from '../inputController';
import type { WaveModifierContext } from '../waveModifiers';
import type { DamagePlayerFn } from './hazardsSystem';

export interface BiomeTransitionState {
  readonly from: BiomeActConfig;
  readonly durationSec: number;
  elapsedSec: number;
}

export interface EngineRuntime {
  readonly world: EngineWorldState;
  readonly canvas: HTMLCanvasElement;
  readonly callbacks: EngineCallbacks;
  readonly input: InputController;
  biome: BiomeActConfig;
  /** Visual-only arrival cross-fade from the act's sky to the boss's arena. */
  biomeTransition: BiomeTransitionState | null;
  running: boolean;
  paused: boolean;
  readonly enemyBehaviorCtx: EnemyBehaviorContext;
  readonly modifierCtx: WaveModifierContext;
  readonly onEnemyDeath: (e: EnemyUnit) => void;
  readonly damagePlayer: DamagePlayerFn;
}
