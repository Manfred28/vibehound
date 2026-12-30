import { describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { ENEMY_BULLET_SPEED_MULT, spawnEnemyBullet } from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';

installHeadlessBrowserGlobals();

const DT = 1 / 60;
const VOLLEY_STEP = 0;
const DIAL_STEP = 2;

/** The King alone in the sky, one frame before the given attack of the given phase. */
function facingKing(phase: 1 | 2 | 3, step: number) {
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const actMap = { ...getActMap(generateRunMap(1), 2), bossKind: 'boss_vault_king' as const };
  const def = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, actMap.nodes.find((n) => n.type === 'boss')!, 0),
    planeId: 'terrier',
    currentHull: def.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: def,
    relicIds: [],
  });
  const w = engine.world;
  w.castPlan = null;
  for (let i = 0; i < 60 * 20 && !w.enemies.some((e) => e.kind === 'boss_vault_king' && e.y > 140); i += 1) {
    engine.step(DT);
  }
  const king = w.enemies.find((e) => e.kind === 'boss_vault_king')!;
  king.hp = king.maxHp * { 1: 1, 2: 0.5, 3: 0.2 }[phase];
  king.phase = phase;
  king.phaseShiftTimer = 0;
  king.telegraphTimer = 0;
  king.bossStreamTimer = 0;
  king.bossLullTimer = 0;
  king.bossStepIndex = step;
  king.fireCooldown = 0;
  w.bossIntroHoldTimer = 0;
  for (const b of w.enemyBullets) b.active = false;
  w.activeEnemyBulletCount = 0;
  w.vaultLockboxes.length = 0;
  const shots = () => w.enemyBullets.filter((b) => b.active);
  return { engine, w, king, shots };
}

describe('Vault King boss', () => {
  it.each([
    [1, 4, 0],
    [2, 5, 4],
    [3, 6, 4],
  ] as const)('phase %i dial throws %i coins, of which %i come back', (phase, coins, returning) => {
    const { engine, shots } = facingKing(phase, DIAL_STEP);
    engine.step(DT);
    expect(shots()).toHaveLength(coins * 2);
    expect(shots().filter((b) => b.style === 'gold_coin')).toHaveLength(coins);
    const recalled = shots().filter((b) => b.kinematic === 'recall');
    expect(recalled).toHaveLength(returning);
    expect(recalled.every((b) => b.style === 'gold_coin')).toBe(true);
    engine.destroy();
  });

  it('the coins nearest the player stop about 300px out, hang, then return to the King', () => {
    const { engine, w, king, shots } = facingKing(2, DIAL_STEP);
    w.player.x = king.x;
    w.player.y = 640;
    engine.step(DT);
    const coins = shots().filter((b) => b.kinematic === 'recall');
    const offAim = (angle: number) => Math.abs(Math.atan2(Math.sin(angle - Math.PI / 2), Math.cos(angle - Math.PI / 2)));
    const straight = shots().find((b) => b.style === 'gold_coin' && b.kinematic === 'linear')!;
    expect(Math.max(...coins.map((b) => offAim(b.angle)))).toBeLessThanOrEqual(offAim(straight.angle));

    // The one thrown most directly at the player is far from every wall.
    const coin = coins.sort((a, b) => offAim(a.angle) - offAim(b.angle))[0];
    const { x, y } = coin;
    const serial = coin.bulletSerial;
    const waitFor = (stage: number) => {
      let seconds = 0;
      // Keep the player away from the coin: one that stops next to him fades instead.
      while (coin.kinStage !== stage && seconds < 4) {
        w.player.x = 80;
        w.player.y = 680;
        w.player.hp = w.player.maxHp;
        engine.step(DT);
        seconds += DT;
      }
      return seconds;
    };
    waitFor(1);
    expect(Math.abs(Math.hypot(coin.x - x, coin.y - y) - 300)).toBeLessThan(12);
    expect(Math.abs(waitFor(2) - 0.8)).toBeLessThan(4 * DT);
    for (let i = 0; i < 60 * 1.6 && coin.active && coin.bulletSerial === serial; i += 1) engine.step(DT);
    expect(coin.active && coin.bulletSerial === serial).toBe(false);
    engine.destroy();
  });

  it('throws every dial coin straight when four returning coins do not fit', () => {
    const { engine, w, king, shots } = facingKing(2, DIAL_STEP);
    for (let i = 0; i < 12; i += 1) {
      spawnEnemyBullet(
        w, 100 + i * 20, 600, 0, 1, 7, 'gold_coin',
        { damage: 1, accuracy: 100, isHeavy: false, isBoss: false },
        5, undefined, undefined, false, 'vault_munchkin', undefined,
        { kind: 'recall', triggerAt: 4, auxDuration: 1, ownerId: king.id }
      );
    }
    engine.step(DT);
    const dial = shots().filter((b) => b.y < 500);
    expect(dial).toHaveLength(10);
    expect(dial.every((b) => b.kinematic === 'linear')).toBe(true);
    engine.destroy();
  });

  it.each([1, 2, 3] as const)('phase %i opening volley: the middle bar grows only in phase 3', (phase) => {
    const { engine, w, shots } = facingKing(phase, VOLLEY_STEP);
    w.player.y = 640;
    engine.step(DT);
    const bars = shots().filter((b) => b.style === 'bullion_bar');
    expect(bars).toHaveLength(3);
    expect(bars.map((b) => b.kinematic)).toEqual(['linear', phase === 3 ? 'swell' : 'linear', 'linear']);
    if (phase === 3) {
      const middle = bars[1];
      const damage = middle.damage;
      expect(middle.radius).toBe(8);
      w.player.x = 80;
      const seconds = 340 / (292 * ENEMY_BULLET_SPEED_MULT);
      for (let i = 0; i < seconds / DT; i += 1) engine.step(DT);
      expect(middle.active).toBe(true);
      expect(middle.radius).toBe(30);
      expect(middle.damage).toBe(damage);
    }
    engine.destroy();
  });
});
