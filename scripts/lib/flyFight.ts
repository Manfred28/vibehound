/** Hands the engine's controls to the automated pilot until the fight ends or stalls. */
import type { WinghoundEngine } from '../../src/game/engine';
import { isWindBlowing } from '../../src/game/engine/flightSky';
import { dispatchHeadlessKey } from './headlessEngine';
import { PILOT_DECISION_FRAMES, SimPilot } from './simPilot';

const FRAME = 1 / 60;
/** A fight ends as a stall when no enemy is hurt or killed for this long, or at the hard cap. */
const STALL_FRAMES = 60 * 45;
const MAX_FIGHT_FRAMES = 60 * 300;

const MOVE_KEYS = ['KeyA', 'KeyD', 'KeyW', 'KeyS'] as const;

function holdKeys(held: Set<string>, moveX: number, moveY: number): void {
  const want = [moveX < 0, moveX > 0, moveY < 0, moveY > 0];
  MOVE_KEYS.forEach((code, i) => {
    if (want[i] === held.has(code)) return;
    dispatchHeadlessKey(want[i] ? 'keydown' : 'keyup', code);
    if (want[i]) held.add(code);
    else held.delete(code);
  });
}

export function flyUntilOver(
  engine: WinghoundEngine,
  isOver: () => boolean
): { killFrame: number; frame: number; hadNaN: boolean } {
  const w = engine.world;
  const pilot = new SimPilot();
  const held = new Set<string>();
  let killFrame = 0;
  let progress = 0;
  let progressFrame = 0;
  let hadNaN = false;
  let frame = 0;
  for (; frame < MAX_FIGHT_FRAMES && !isOver(); frame += 1) {
    if (frame % PILOT_DECISION_FRAMES === 0) {
      const cmd = pilot.decide(w);
      holdKeys(held, cmd.moveX, cmd.moveY);
      if (cmd.dash) engine.triggerDash();
    }
    engine.step(FRAME);
    // Waiting out the wind is progress too: nothing is there to be hurt.
    if (w.stageDamageDealt + w.kills !== progress || isWindBlowing(w)) {
      progress = w.stageDamageDealt + w.kills;
      progressFrame = frame;
    } else if (frame - progressFrame > STALL_FRAMES) {
      break;
    }
    if (w.bossLootWindowSec > 0 && killFrame === 0) killFrame = frame + 1;
    if (!Number.isFinite(w.player.x + w.player.y + w.player.hp)) hadNaN = true;
  }
  holdKeys(held, 0, 0);
  for (const e of w.enemies) {
    if (!Number.isFinite(e.x + e.y + e.hp)) hadNaN = true;
  }
  return { killFrame, frame, hadNaN };
}
