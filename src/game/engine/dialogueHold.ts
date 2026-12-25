/**
 * Blocking conversations (first meeting with a boss): the fight stands still while the
 * plane glides in from below the arena, and resumes once the talk and the glide are over.
 */
import { WORLD_H } from '../engineState';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';

export const PLAYER_ENTRY_SEC = 1.4;
export const PLAYER_START_Y = WORLD_H * 0.72;
const PLAYER_ENTRY_FROM_Y = WORLD_H + 70;

export function setDialogueHold(rt: EngineRuntime, held: boolean): void {
  const w = rt.world;
  if (w.dialogueHold === held) return;
  w.dialogueHold = held;
  if (held) {
    w.playerEntryTimer = PLAYER_ENTRY_SEC;
    w.player.y = PLAYER_ENTRY_FROM_Y;
    w.player.vx = 0;
    w.player.vy = 0;
  }
}

/** Returns true while the simulation must stay frozen this frame. */
export function tickDialogueHold(rt: EngineRuntime, dt: number): boolean {
  const w = rt.world;
  if (!w.dialogueHold && w.playerEntryTimer <= 0) return false;

  w.playerEntryTimer = Math.max(0, w.playerEntryTimer - dt);
  const left = w.playerEntryTimer / PLAYER_ENTRY_SEC;
  w.player.y = PLAYER_START_Y + (PLAYER_ENTRY_FROM_Y - PLAYER_START_Y) * left ** 3;
  w.player.propAngle += dt * 42;
  w.player.scarfPhase += dt * 11;
  // A roll pressed during the talk must not fire when the fight resumes.
  rt.input.consumeDashPressed();

  w.hudEmitAccum += dt;
  if (w.hudEmitAccum >= 0.065) {
    w.hudEmitAccum = 0;
    emitHudSnapshot(rt);
  }
  return true;
}
