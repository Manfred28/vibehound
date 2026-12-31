import { beforeEach, describe, expect, it } from 'vitest';
import {
  createInitialWorldState,
  ENEMY_BULLET_RADII,
  spawnEnemyBullet,
  spawnVortexZone,
  type EnemyBullet,
  type EngineWorldState,
} from '../engineState';
import { updateEnemyBullets } from '../engine/hazardsSystem';
import type { EnemyBulletKinematicSpec } from '../world/enemyBullets';
import { VORTEX_BULLET_SLOW } from '../world/constants';

const DT = 1 / 120;
const ATTACK = { damage: 10, accuracy: 100, isHeavy: false, isBoss: false };

describe('Gravity Vortex slows enemy bullets (ORD-R2)', () => {
  let world: EngineWorldState;
  beforeEach(() => {
    world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 680;
  });

  const openVortex = (x = 600, y = 300) => spawnVortexZone(world, x, y, 100, 20, 200, 0, 60, false);
  const shoot = (x: number, y: number, angle = 0, spec?: EnemyBulletKinematicSpec, wave?: { amp: number; freq: number }): EnemyBullet =>
    spawnEnemyBullet(
      world, x, y, angle, 200, ENEMY_BULLET_RADII.crystal_fang, 'crystal_fang', ATTACK, 8,
      undefined, wave, false, undefined, undefined, spec
    )!;
  const fly = (sec: number) => {
    for (let i = 0; i < Math.round(sec / DT); i += 1) updateEnemyBullets(world, DT, () => {});
  };

  it('keeps the slow at 65%, inside the rule', () => {
    expect(VORTEX_BULLET_SLOW).toBe(0.65);
    expect(VORTEX_BULLET_SLOW).toBeGreaterThanOrEqual(0.6);
  });

  it('slows a bullet inside, without turning it, and lets it go at full speed', () => {
    openVortex();
    const b = shoot(520, 300);
    const speed = Math.hypot(b.vx, b.vy);
    fly(0.2);
    expect(b.x - 520).toBeCloseTo(speed * 0.2 * 0.65, 1);
    expect(b.y).toBeCloseTo(300, 5);
    fly(2);
    expect(b.x).toBeGreaterThan(700);
    const outside = b.x;
    fly(0.2);
    expect(b.x - outside).toBeCloseTo(speed * 0.2, 1);
    expect(b.active).toBe(true);
  });

  it('leaves bullets outside, and closed vortices, alone', () => {
    openVortex();
    const far = shoot(300, 600);
    const speed = Math.hypot(far.vx, far.vy);
    fly(0.2);
    expect(far.x - 300).toBeCloseTo(speed * 0.2, 1);
    world.vortexZones[0].active = false;
    const near = shoot(560, 300);
    fly(0.2);
    expect(near.x - 560).toBeCloseTo(speed * 0.2, 1);
  });

  it('slows once however many vortices overlap', () => {
    for (let i = 0; i < 4; i += 1) openVortex();
    const b = shoot(560, 300);
    const speed = Math.hypot(b.vx, b.vy);
    fly(0.2);
    expect(b.x - 560).toBeCloseTo(speed * 0.2 * 0.65, 1);
  });

  it.each<{ name: string; spec?: EnemyBulletKinematicSpec; wave?: { amp: number; freq: number } }>([
    { name: 'wave', wave: { amp: 24, freq: 7 } },
    { name: 'rail_accel', spec: { kind: 'rail_accel', triggerAt: 0.1, speedMult: 2 } },
    { name: 'lazy_seeker', spec: { kind: 'lazy_seeker', triggerAt: 0.65, turnRate: 1.9, turnBudget: 0.85 } },
  ])('keeps the path of a $name shot, only slower', ({ spec, wave }) => {
    const path = (withVortex: boolean) => {
      world = createInitialWorldState();
      world.player.x = 600;
      world.player.y = 700;
      if (withVortex) spawnVortexZone(world, 600, 300, 100, 20, 200, 0, 60, false);
      const b = shoot(560, 300, 0, spec, wave);
      fly(withVortex ? 0.2 / 0.65 : 0.2);
      return b;
    };
    const free = path(false);
    const slowed = path(true);
    expect(Math.abs(slowed.x - free.x)).toBeLessThan(2);
    expect(Math.abs(slowed.y - free.y)).toBeLessThan(2);
  });

  it('does not use up the life of a bullet faster than its flight', () => {
    openVortex();
    const b = shoot(560, 300);
    const life = b.lifetime;
    fly(0.2);
    expect(life - b.lifetime).toBeCloseTo(0.2 * 0.65, 3);
  });
});
