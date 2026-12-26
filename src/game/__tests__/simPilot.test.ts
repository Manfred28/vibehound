import { describe, expect, it } from 'vitest';
import { runCombatRun } from '../../../scripts/lib/combatRun';
import { HAZARD_READERS, readThreats } from '../../../scripts/lib/pilotThreats';
import { SimPilot } from '../../../scripts/lib/simPilot';
import { HAZARD_REGISTRY } from '../engine/hazardRegistry';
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

  it('replays the same run from the same seed', () => {
    const first = runCombatRun('terrier', 0, 1000);
    expect(first.hadNaN).toBe(false);
    expect(first.fights.length).toBeGreaterThan(0);
    expect(runCombatRun('terrier', 0, 1000)).toEqual(first);
  }, 60_000);
});
