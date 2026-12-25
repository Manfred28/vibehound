/**
 * Ascension 5, "The Music Stops": in its last phase every boss adds one attack of its own to the
 * ones it already has. Each is announced by a ring, then plays out over a few beats.
 */
import { getScaledEnemyAttack } from '../enemies/scaling';
import {
  spawnBlastRing,
  spawnEnemyBullet,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import type { EnemyBulletStyle } from '../sprites';
import type { BossKindId } from '../types';

const FIRST_WAIT_SEC = 2;
const REST_SEC = 4.5;
const WARNING_SEC = 1;

/** What the verse was aimed at when it was announced. */
interface VerseAim {
  x: number;
  y: number;
  angle: number;
}

type Shoot = (
  x: number,
  y: number,
  angle: number,
  speed: number,
  style: EnemyBulletStyle,
  opts?: { wave?: { amp: number; freq: number; phase?: number }; bounces?: number }
) => void;

interface FinalVerse {
  name: string;
  beats: number;
  beatSec: number;
  play: (beat: number, shoot: Shoot, boss: EnemyUnit, aim: VerseAim) => void;
}

const DOWN = Math.PI / 2;
const TURN = Math.PI * 2;

export const FINAL_VERSES: Record<BossKindId, FinalVerse> = {
  // Shots from both edges, each row filling the gaps of the last.
  boss_zeppelin: {
    name: 'BROADSIDE',
    beats: 4,
    beatSec: 0.7,
    play: (beat, shoot) => {
      const fromLeft = beat % 2 === 0;
      for (let y = 150 + (beat % 2) * 60; y < WORLD_H; y += 120) {
        shoot(fromLeft ? 8 : WORLD_W - 8, y, fromLeft ? 0 : Math.PI, 210, 'amber_yarn');
      }
    },
  },
  // Rings that sway, with a way out that moves.
  boss_arachne: {
    name: 'THE LAST WEB',
    beats: 3,
    beatSec: 0.8,
    play: (beat, shoot, boss, aim) => {
      for (let i = 3; i < 20; i += 1) {
        const angle = aim.angle + beat * 0.5 + ((i - 1) / 20) * TURN;
        shoot(boss.x, boss.y, angle, 185, 'silk_bolus', { wave: { amp: 16, freq: 4, phase: i } });
      }
    },
  },
  // Five hands of cards, dealt quickly from left to right.
  boss_rook: {
    name: 'ALL IN',
    beats: 5,
    beatSec: 0.35,
    play: (beat, shoot, boss, aim) => {
      const deal = aim.angle + (beat - 2) * 0.28;
      for (const card of [-0.09, 0, 0.09]) shoot(boss.x, boss.y, deal + card, 270, 'boss_diamond');
    },
  },
  // Embers from the top with one gap that walks.
  boss_ignis: {
    name: 'EMBER RAIN',
    beats: 5,
    beatSec: 0.65,
    play: (beat, shoot, _boss, aim) => {
      const start = Math.floor(aim.x / 92);
      const gap = start + (aim.x < WORLD_W / 2 ? beat : -beat);
      for (let lane = 0; lane < 14; lane += 1) {
        if (Math.abs(lane - gap) > 1) shoot(lane * 92 + 42, 8, DOWN, 200, 'magma_glob');
      }
    },
  },
  // One censer swinging across where you were.
  boss_purrdition: {
    name: 'LAST RITES',
    beats: 16,
    beatSec: 0.11,
    play: (beat, shoot, boss, aim) => {
      shoot(boss.x, boss.y, aim.angle + Math.sin((beat / 15) * Math.PI * 2) * 0.75, 235, 'hell_ember');
    },
  },
  // Coins that come back off the walls once.
  boss_vault_king: {
    name: 'EVERY LAST COIN',
    beats: 2,
    beatSec: 1,
    play: (beat, shoot, boss) => {
      for (let i = 0; i < 11; i += 1) {
        shoot(boss.x, boss.y, ((i + beat / 2) / 11) * TURN, 195, 'gold_coin', { bounces: 1 });
      }
    },
  },
  // Blades from both upper corners, crossing.
  boss_nyx_void: {
    name: 'NO MORE LETTERS',
    beats: 4,
    beatSec: 0.55,
    play: (beat, shoot, _boss, aim) => {
      const x = beat % 2 === 0 ? 12 : WORLD_W - 12;
      const angle = Math.atan2(aim.y - 12, aim.x - x);
      for (const blade of [-0.36, -0.18, 0, 0.18, 0.36]) shoot(x, 12, angle + blade, 245, 'void_lance');
    },
  },
  // A circle that closes in, with one side left open.
  boss_maw_leviathan: {
    name: 'DRAWN IN',
    beats: 2,
    beatSec: 1.3,
    play: (beat, shoot, _boss, aim) => {
      for (let i = 0; i < 13; i += 1) {
        const side = aim.angle + beat * Math.PI + ((i + 2) / 18) * TURN;
        const x = aim.x + Math.cos(side) * 400;
        const y = aim.y + Math.sin(side) * 400;
        if (x > 0 && x < WORLD_W && y > 0 && y < WORLD_H) shoot(x, y, side + Math.PI, 150, 'void_orb');
      }
    },
  },
  // Four turning arms of light.
  boss_solarius_light: {
    name: 'NOON',
    beats: 14,
    beatSec: 0.16,
    play: (beat, shoot, boss) => {
      for (let arm = 0; arm < 4; arm += 1) {
        shoot(boss.x, boss.y, arm * (Math.PI / 2) + beat * 0.13, 210, 'solar_orb');
      }
    },
  },
};

export function tickFinalVerse(w: EngineWorldState, boss: EnemyUnit, dt: number, canFire: boolean): void {
  const enc = w.activeEncounter;
  if ((enc?.ascension ?? 0) < 5 || boss.kind !== enc?.bossKind || boss.phase < 3 || !canFire) return;
  if ((boss.invulnTimer ?? 0) > 0 || boss.phaseSetpieceActive) return;
  const verse = FINAL_VERSES[boss.kind as BossKindId];
  const state = (boss.finalVerse ??= { timer: FIRST_WAIT_SEC, beat: -1, aim: { x: 0, y: 0, angle: 0 } });
  state.timer -= dt;
  if (state.timer > 0) return;

  if (state.beat < 0) {
    const { x, y } = w.player;
    state.aim = { x, y, angle: Math.atan2(y - boss.y, x - boss.x) };
    state.beat = 0;
    state.timer = WARNING_SEC;
    spawnBlastRing(w, boss.x, boss.y, boss.radius + 90, '#FEF08A', true);
    spawnFloatingText(w, boss.x, boss.y - boss.radius - 24, verse.name, '#FEF08A', 1.2);
    return;
  }

  const attack = getScaledEnemyAttack('boss_spread', enc.act);
  verse.play(
    state.beat,
    (x, y, angle, speed, style, opts) =>
      spawnEnemyBullet(
        w, x, y, angle, speed, 8, style, attack, 7, undefined, opts?.wave, false, boss.kind,
        opts?.bounces ? { bouncesRemaining: opts.bounces } : undefined
      ),
    boss,
    state.aim
  );
  state.beat += 1;
  state.timer = verse.beatSec;
  if (state.beat >= verse.beats) {
    state.beat = -1;
    state.timer = REST_SEC;
  }
}
