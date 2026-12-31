import { describe, expect, it } from 'vitest';
import { runCombatRun } from '../../../scripts/lib/combatRun';
import { HAZARD_READERS, readThreats } from '../../../scripts/lib/pilotThreats';
import { pullStep, SimPilot } from '../../../scripts/lib/simPilot';
import { HAZARD_REGISTRY } from '../engine/hazardRegistry';
import { updateRuneSeals } from '../engine/hazardsSystem';
import { createInitialWorldState } from '../engineState';

describe('run-sim pilot', () => {
  it('has a reader for every registered hazard', () => {
    expect(Object.keys(HAZARD_READERS).sort()).toEqual(HAZARD_REGISTRY.map((h) => h.key).sort());
  });

  it('flies out of a telegraphed blast and stays put without one', () => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 432;
    const blast = { x: 640, y: 432, radius: 100, age: 0, duration: 0.9, damage: 20, accuracy: 100 };

    const calm = new SimPilot();
    const alert = new SimPilot();
    const fly = (pilot: SimPilot) => Array.from({ length: 6 }, () => pilot.decide(world)).pop()!;

    expect(fly(calm)).toMatchObject({ moveX: 0, moveY: 0, dash: false });
    world.lavaFissures = [blast];
    expect(readThreats(world)).toHaveLength(1);
    const escape = fly(alert);
    expect(Math.abs(escape.moveX) + Math.abs(escape.moveY)).toBeGreaterThan(0);
  });

  it('sees which way a halo travels', () => {
    const world = createInitialWorldState();
    const halo = {
      ownerEnemyId: 1, x: 640, y: 432, currentRadius: 195, maxRadius: 195, minRadius: 18, expandSpeed: 135,
      ringThickness: 12, gapAngle: 0, gapHalfAngle: 0.49, age: 0, telegraphSec: 0.56, damage: 10, accuracy: 100,
    };
    world.haloMines = [{ ...halo, direction: 'implode' }, halo];
    expect(readThreats(world)).toMatchObject([{ speed: -135, minR: 18 }, { speed: 135 }]);
  });

  it.each([20, 60, 95])('feels a gravity well drag the plane as the engine does, from %ipx away', (gap) => {
    const world = createInitialWorldState();
    Object.assign(world.player, { x: 640 + gap, y: 432 });
    world.runeSeals = [
      { x: 640, y: 432, radius: 68, age: 0.5, duration: 1.45, damage: 15, accuracy: 100, isVoidWell: true, pullStrength: 88 },
    ];
    const pull = readThreats(world).find((t) => t.kind === 'pull')!;
    const dt = 1 / 60;
    const [dx] = pullStep(pull, world.player.x, world.player.y, 0, dt);
    updateRuneSeals(world, dt, () => {});
    expect(dx).toBeLessThan(0);
    expect(640 + gap + dx).toBeCloseTo(world.player.x, 6);
  });

  describe('Hold the Line', () => {
    const ring = {
      x: 926, y: 405, targetX: 926, targetY: 405, radius: 186, progress: 0.44, isPlayerInside: false, completed: false,
      lockedWave: 2, totalRelays: 5, intensityTier: 2 as const, reinforceTimer: 3, eliteSpawnedForTier2: false, tier3ElitesSpawned: 0,
    };
    const flyFrom = (x: number, lockedWave: number, catX?: number) => {
      const world = createInitialWorldState();
      Object.assign(world.player, { x, y: 405 });
      world.wave = 3;
      world.holdZone = { ...ring, lockedWave };
      if (catX !== undefined) world.enemies = [{ id: 1, x: catX, y: 405, vx: 0, vy: 0, hp: 75, radius: 18 } as never];
      const pilot = new SimPilot();
      return Array.from({ length: 6 }, () => pilot.decide(world)).pop()!;
    };

    it('heads for the next ring at once, or the relay never locks', () => {
      expect(flyFrom(628, 2).moveX).toBe(1);
    });

    it('leaves a locked ring to hunt the last cat', () => {
      expect(flyFrom(775, 3, 80).moveX).toBe(-1);
    });
  });

  it('replays the same run from the same seed', () => {
    const first = runCombatRun('terrier', 0, 1000);
    expect(first.hadNaN).toBe(false);
    expect(first.fights.length).toBeGreaterThan(0);
    expect(runCombatRun('terrier', 0, 1000)).toEqual(first);
  }, 60_000);
});
