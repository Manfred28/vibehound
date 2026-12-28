import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createModuleItem } from '../catalog';
import { compileBarrelPlan } from '../chainCompiler';
import { createInitialWorldState, PLAYER_BULLET_CAP, spawnVortexZone, type EnemyUnit } from '../engineState';
import {
  applyChargeStatus,
  emitCastNode,
  triggerChargeDischarge,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from '../ordnanceCombat';

function makeEnemy(overrides: Partial<EnemyUnit> & { id: number; x: number; y: number }): EnemyUnit {
  return {
    kind: 'tabby_scout',
    level: 45,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 22,
    hp: 2000,
    maxHp: 2000,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 1,
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle: 0,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: 0,
    orbitDir: 1,
    targetX: overrides.x,
    targetY: overrides.y,
    scoreValue: 100,
    dropChance: 0,
    isElite: false,
    ...overrides,
  };
}

describe('Lightning Charge / Discharge & Ball Lightning (Phase 1 §5.2 / ORD-R12)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stacks Charge up to 3 and decays cleanly after 4 seconds', () => {
    const world = createInitialWorldState();
    const enemy = makeEnemy({ id: 1, x: 400, y: 300 });
    world.enemies.push(enemy);

    applyChargeStatus(world, enemy, 2);
    expect(enemy.chargeStacks).toBe(2);
    expect(enemy.chargeTimer).toBeCloseTo(4.0, 2);

    applyChargeStatus(world, enemy, 3);
    expect(enemy.chargeStacks).toBe(3);

    updateFireZonesAndStatus(world, 4.1, () => {});
    expect(enemy.chargeStacks).toBe(0);
    expect(enemy.chargeTimer ?? 0).toBe(0);
  });

  it('Discharge consumes Charge stacks, arcs 35% crit damage to N nearby foes, and never applies Charge or recurses (ORD-R12)', () => {
    const world = createInitialWorldState();
    const src = makeEnemy({ id: 10, x: 400, y: 300 });
    const near1 = makeEnemy({ id: 11, x: 470, y: 300 });
    const near2 = makeEnemy({ id: 12, x: 400, y: 380 });
    const far = makeEnemy({ id: 13, x: 750, y: 300 }); // > 180px out of range
    world.enemies.push(src, near1, near2, far);

    applyChargeStatus(world, src, 2);
    const hits = triggerChargeDischarge(world, src, 1000, 'arc', 0, false);

    expect(hits).toBe(2);
    expect(src.chargeStacks).toBe(0);
    expect(src.chargeTimer ?? 0).toBe(0);
    // 35% of 1000 = 350 damage to each of the 2 nearest foes within 180px
    expect(near1.hp).toBe(2000 - 350);
    expect(near2.hp).toBe(2000 - 350);
    expect(far.hp).toBe(2000);
    // Secondary damage (ORD-R12) must NOT apply Charge stacks to arced targets
    expect(near1.chargeStacks ?? 0).toBe(0);
    expect(near2.chargeStacks ?? 0).toBe(0);
  });

  it('fires one Ball Lightning orb per cast with no limit in flight, converts Pierce -> zap targets, Bounce -> expiry re-aim, and zaps enemies within 120px', () => {
    // No crits: a crit spends the Charge that this test counts.
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [
        createModuleItem('pierce_choke', false),
        createModuleItem('ricochet_fins', false),
        createModuleItem('ball_lightning', false),
        null,
      ],
    };
    const plan = compileBarrelPlan(barrel);

    const block = plan.blocks[0].rootNodes[0];
    expect(block.projectileType).toBe('ball_lightning');
    // Pierce adds extra zap targets above base 2
    expect(block.ballZapTargets).toBeGreaterThan(2);

    const world = createInitialWorldState();
    const e1 = makeEnemy({ id: 21, x: 420, y: 300 });
    const e2 = makeEnemy({ id: 22, x: 450, y: 320 });
    world.enemies.push(e1, e2);

    // Emit 5 orbs -> all of them stay in flight
    for (let k = 0; k < 5; k += 1) {
      emitCastNode(world, block, 380, 300, 0, 1, -1, () => {});
    }
    let activeBalls = 0;
    let firstBall = null;
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = world.playerBullets[i];
      if (b.active && b.projectileType === 'ball_lightning') {
        activeBalls += 1;
        if (!firstBall) firstBall = b;
      }
    }
    expect(activeBalls).toBe(5);
    expect(firstBall).not.toBeNull();
    // Bounce converted to expiry re-aims; wall bounces zeroed & infinite pierce
    expect(firstBall!.ballReaimBounces).toBeGreaterThan(0);
    expect(firstBall!.bounces).toBe(0);
    expect(firstBall!.pierce).toBeGreaterThanOrEqual(999);

    // Step simulation 0.35s -> periodic zap damages nearby foes and applies Charge
    for (let s = 0; s < 22; s += 1) {
      updatePlayerBullets(world, 1 / 60, () => {});
    }
    expect(e1.hp).toBeLessThan(2000);
    expect(e2.hp).toBeLessThan(2000);
    expect(e1.chargeStacks).toBeGreaterThan(0);
    expect(e2.chargeStacks).toBeGreaterThan(0);

    // Critical zaps discharge it
    roll.mockReturnValue(0);
    for (let s = 0; s < 22; s += 1) {
      updatePlayerBullets(world, 1 / 60, () => {});
    }
    expect(e1.dischargedAt).toBeDefined();
    expect(e2.dischargedAt).toBeDefined();
    roll.mockRestore();
  });

  it('sets off the On-Expire payload of an orb inside the arena, however many follow it', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [
        createModuleItem('ball_lightning', false),
        createModuleItem('on_expire_trigger', false),
        createModuleItem('rivet_bolt', false),
        null,
      ],
    };
    const node = compileBarrelPlan(barrel).blocks[0].rootNodes[0];
    const world = createInitialWorldState();
    // Out of the orbs' reach: payloads aim back at it from the edge.
    world.enemies.push(makeEnemy({ id: 30, x: 200, y: 640, hp: 1e6, maxHp: 1e6 }));
    const payloads = new Set<number>();
    for (let f = 0; f < 60 * 10; f += 1) {
      world.totalTime = f / 60;
      world.spawnsThisFrame = 0;
      if (f < 60 * 6 && f % 50 === 0) emitCastNode(world, node, 640, 360, 0, 1, -1, () => {});
      updatePlayerBullets(world, 1 / 60, () => {});
      for (const b of world.playerBullets) {
        if (b.active && b.projectileType === 'rivet') {
          payloads.add(b.serial);
          expect(b.x).toBeLessThanOrEqual(world.arenaBounds.maxX);
        }
      }
    }
    expect(payloads.size).toBe(8);
  });

  it('adds up the damage of overlapping vortices', () => {
    const hurt = (count: number) => {
      const world = createInitialWorldState();
      const foe = makeEnemy({ id: 31, x: 400, y: 300 });
      world.enemies.push(foe);
      for (let i = 0; i < count; i += 1) spawnVortexZone(world, 400, 300, 100, 40, 0, 0, 3, false);
      for (let f = 0; f < 30; f += 1) updateFireZonesAndStatus(world, 1 / 60, () => {});
      return foe.maxHp - foe.hp;
    };
    expect(hurt(1)).toBeGreaterThan(0);
    expect(hurt(3)).toBe(hurt(1) * 3);
  });
});
