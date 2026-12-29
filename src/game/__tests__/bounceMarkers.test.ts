import { describe, expect, it } from 'vitest';
import { magmaTortieHandler } from '../enemies/act3MoltenCats';
import { createWallBounceForecast, forecastWallBounce } from '../engine/bulletBounce';
import { updateEnemyBullets } from '../engine/hazardsSystem';
import {
  createInitialWorldState,
  ENEMY_BULLET_RADII,
  spawnEnemyBullet,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import {
  MAX_VOLLEY_WALL_MARKS,
  renderBounceBrackets,
  renderBounceWallMarks,
} from '../rendering/bounceMarkers';

const DT = 1 / 60;

function fireDisc(
  world: EngineWorldState,
  x: number,
  angle: number,
  opts: { bounces?: number; bank?: boolean; lifetime?: number } = {}
): void {
  spawnEnemyBullet(
    world, x, 300, angle, 220, ENEMY_BULLET_RADII.solar_disc, 'solar_disc',
    { damage: 12, accuracy: 100, isHeavy: false, isBoss: false },
    opts.lifetime ?? 6, undefined, undefined, false, undefined,
    { bouncesRemaining: opts.bounces ?? 1, isBankShot: opts.bank }
  );
}

/** Counts drawing groups; every marker draws inside one save/restore pair. */
function countingContext(): { ctx: CanvasRenderingContext2D; marks: () => number } {
  let saves = 0;
  const ctx = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
    get: (target, key) =>
      key in target ? target[key as string] : () => void (key === 'save' && (saves += 1)),
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, marks: () => saves };
}

describe('Bounce markers', () => {
  it.each([0, 2.6, -0.5, -2.2])('forecasts the bounce the shot really makes (angle %s)', (angle) => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 600;
    fireDisc(world, 640, angle);
    const b = world.enemyBullets[0];
    const f = createWallBounceForecast();
    expect(forecastWallBounce(world, b, f)).toBe(true);

    let t = 0;
    while (b.bouncesRemaining > 0 && t < 6) {
      updateEnemyBullets(world, DT, () => {});
      t += DT;
    }
    expect(Math.abs(t - f.t)).toBeLessThan(DT * 2);
    expect(Math.hypot(b.x - f.x, b.y - f.y)).toBeLessThan(6);
    expect(Math.cos(b.angle - f.angle)).toBeGreaterThan(0.999);
    expect(forecastWallBounce(world, b, f)).toBe(false);
  });

  it('stays quiet for a shot that burns out before the wall', () => {
    const world = createInitialWorldState();
    fireDisc(world, 640, 0, { lifetime: 0.3 });
    expect(forecastWallBounce(world, world.enemyBullets[0], createWallBounceForecast())).toBe(false);
  });

  it('brackets a shot only while it has a bounce left', () => {
    const world = createInitialWorldState();
    fireDisc(world, 640, 0);
    fireDisc(world, 640, 0, { bounces: 0 });
    const { ctx, marks } = countingContext();
    renderBounceBrackets(ctx, world, world.enemyBullets[0], 0);
    expect(marks()).toBe(1);
    renderBounceBrackets(ctx, world, world.enemyBullets[1], 1);
    expect(marks()).toBe(1);
  });

  it('marks the wall within 1.0s ahead (including bank shots) and caps non-bank volleys', () => {
    const world = createInitialWorldState();
    const wallMarks = () => {
      const { ctx, marks } = countingContext();
      renderBounceWallMarks(ctx, world);
      return marks();
    };
    // Far from the wall (~3.1s away at 220 px/s): both normal and bank shots stay quiet until 1.0s out.
    fireDisc(world, world.arenaBounds.minX + 700, Math.PI);
    fireDisc(world, world.arenaBounds.minX + 700, Math.PI, { bank: true });
    expect(wallMarks()).toBe(0);
    // Bank shot within 1.0s (~0.68s away) gets marked outside the volley cap.
    fireDisc(world, world.arenaBounds.minX + 165, Math.PI, { bank: true });
    expect(wallMarks()).toBe(1);
    for (let i = 0; i < 9; i += 1) fireDisc(world, world.arenaBounds.minX + 60 + i * 5, Math.PI);
    expect(wallMarks()).toBe(1 + MAX_VOLLEY_WALL_MARKS);
  });

  it('guarantees bounced enemy shots retain enough lifetime after rebounding to stay a threat', () => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 300;
    // Shot starts 110px from the left wall with only 0.65s lifetime (hits wall around 0.44s with ~0.2s left).
    fireDisc(world, world.arenaBounds.minX + 110, Math.PI, { lifetime: 0.65 });
    const b = world.enemyBullets[0];
    let t = 0;
    while (b.bouncesRemaining > 0 && t < 2) {
      updateEnemyBullets(world, DT, () => {});
      t += DT;
    }
    expect(b.active).toBe(true);
    expect(b.bouncesRemaining).toBe(0);
    expect(b.lifetime).toBeGreaterThanOrEqual(2.5);
  });

  it('ignores negative wall intersection times when a bullet is past the bounce pad heading outward', () => {
    const world = createInitialWorldState();
    fireDisc(world, world.arenaBounds.minX + 2, Math.PI, { lifetime: 4 });
    const b = world.enemyBullets[0];
    expect(forecastWallBounce(world, b, createWallBounceForecast())).toBe(false);
  });

  it("marks Forge-Captain Cinder's bank shots but not the slag she aims straight at the player", () => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 560;
    const cinder = {
      ...magmaTortieHandler.initSpawn({ world, edge: 'top' }),
      kind: 'magma_tortie', isMiniboss: true, isElite: true, level: 1, radius: 40,
      x: 500, y: 200, targetX: 500, targetY: 200, stateTimer: 5, spiralAngle: 1,
      fireCooldown: 0, telegraphTimer: 0, orbitDir: 1,
    } as unknown as EnemyUnit;
    magmaTortieHandler.update(
      cinder,
      { world, spawnEnemy: () => undefined, spawnPhysicalLoot: () => {} },
      DT, Math.PI / 2, true
    );
    const slag = world.enemyBullets.filter((b) => b.active && b.style === 'magma_glob');
    expect(slag.map((b) => [b.bouncesRemaining, b.isBankShot])).toEqual([[1, true], [1, true], [0, false]]);
  });
});
