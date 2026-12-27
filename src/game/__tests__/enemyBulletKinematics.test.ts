import { describe, expect, it } from 'vitest';
import { updateEnemyBullets } from '../engine/hazardsSystem';
import {
  createDefaultPlayerBullet,
  createInitialWorldState,
  ENEMY_BULLET_RADII,
  ENEMY_BULLET_SPEED_MULT,
  formatEnemyBulletSource,
  spawnEnemyBullet,
} from '../engineState';
import { clearEnemyBulletsWithChaff } from '../ordnance/chaff';

const DT = 1 / 60;
const NOOP_DMG = () => {};

function baseAttack(isHeavy = false) {
  return { damage: 12, accuracy: 100, isHeavy, isBoss: false };
}

function stepBullets(world: ReturnType<typeof createInitialWorldState>, seconds: number): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    updateEnemyBullets(world, DT, NOOP_DMG);
  }
}

describe('Enemy bullet kinematics & guardrails', () => {
  it('rail_accel locks heading, glides slowly, then snaps to kinSpeedMult with finite state', () => {
    const world = createInitialWorldState();
    world.player.x = 640;
    world.player.y = 560;
    const speed = 220;
    const launchAngle = Math.PI / 2;

    spawnEnemyBullet(
      world,
      640,
      140,
      launchAngle,
      speed,
      ENEMY_BULLET_RADII.magenta_needle,
      'magenta_needle',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'siamese_sniper',
      undefined,
      { kind: 'rail_accel', triggerAt: 0.38, initialSpeedMult: 0.42, speedMult: 2.05 }
    );

    const b = world.enemyBullets[0];
    expect(b.active).toBe(true);
    expect(b.kinematic).toBe('rail_accel');
    expect(b.kinStage).toBe(0);
    expect(formatEnemyBulletSource(b)).toBe('siamese_sniper.shot.rail_accel');

    const nominalSpd = speed * ENEMY_BULLET_SPEED_MULT;
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(nominalSpd * 0.42, 3);

    // Move player far to the right during the charge window — bullet must NOT re-aim
    world.player.x = 1120;
    world.player.y = 200;
    stepBullets(world, 0.25);
    expect(b.kinStage).toBe(0);
    expect(b.angle).toBeCloseTo(launchAngle, 5);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(nominalSpd * 0.42, 3);

    // Advance past triggerAt (0.38s)
    stepBullets(world, 0.2);
    expect(b.kinStage).toBe(2);
    expect(b.angle).toBeCloseTo(launchAngle, 5);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(nominalSpd * 2.05, 2);
    expect(Number.isFinite(b.x + b.y + b.vx + b.vy)).toBe(true);
  });

  it('lazy_seeker turns toward an offset player and locks straight once turn budget or time expires', () => {
    const world = createInitialWorldState();
    world.player.x = 940;
    world.player.y = 180;

    spawnEnemyBullet(
      world,
      640,
      180,
      Math.PI / 2, // initially pointing straight down, 90 deg off from player to the right
      240,
      ENEMY_BULLET_RADII.crystal_fang,
      'crystal_fang',
      baseAttack(),
      4.0,
      undefined,
      undefined,
      false,
      'spider_fang',
      undefined,
      { kind: 'lazy_seeker', triggerAt: 0.65, turnRate: 1.9, turnBudget: 0.85 }
    );

    const b = world.enemyBullets[0];
    expect(b.kinematic).toBe('lazy_seeker');
    expect(formatEnemyBulletSource(b)).toBe('spider_fang.shot.lazy_seeker');

    // Step 0.25s: should have turned toward 0 rad (angle decreased from PI/2)
    stepBullets(world, 0.25);
    expect(b.angle).toBeLessThan(Math.PI / 2 - 0.35);
    expect(b.kinStage).toBe(0);

    // Step another 0.45s: turn budget (0.85 rad at 1.9 rad/s = ~0.447s) is exhausted -> locked straight
    stepBullets(world, 0.45);
    expect(b.kinStage).toBe(2);
    expect(b.kinTurnBudget).toBeCloseTo(0, 5);
    const lockedAngle = b.angle;
    expect(Math.abs(Math.PI / 2 - lockedAngle)).toBeLessThanOrEqual(0.85 + 1e-4);

    // Move player to opposite side and step again: heading must stay permanently locked
    world.player.x = 100;
    world.player.y = 600;
    stepBullets(world, 0.3);
    expect(b.angle).toBeCloseTo(lockedAngle, 5);
  });

  it('hang_mine drags to a stop, fizzles cleanly without splitting, and shortens linger near player', () => {
    // Part 1: Normal hang_mine far from player
    const world = createInitialWorldState();
    world.player.x = 120;
    world.player.y = 600;

    spawnEnemyBullet(
      world,
      640,
      180,
      Math.PI / 2,
      220,
      ENEMY_BULLET_RADII.silk_bolus,
      'silk_bolus',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'spider_weaver',
      undefined,
      { kind: 'hang_mine', triggerAt: 0.42, auxDuration: 1.25 }
    );

    const b = world.enemyBullets[0];
    expect(b.kinematic).toBe('hang_mine');
    expect(formatEnemyBulletSource(b)).toBe('spider_weaver.shot.hang_mine');

    stepBullets(world, 0.45);
    expect(b.active).toBe(true);
    expect(b.kinStage).toBe(1);
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);

    // Step past auxDuration (1.25s): fizzles cleanly with zero split bullets spawned
    stepBullets(world, 1.35);
    expect(b.active).toBe(false);
    expect(world.activeEnemyBulletCount).toBe(0);

    // Part 2: Proximity safety guard (< 92px from player near halt shortens linger to <= 0.25s)
    const nearWorld = createInitialWorldState();
    nearWorld.player.x = 640;
    nearWorld.player.y = 225;
    nearWorld.player.invulnTimer = 10; // avoid contact hit consuming it before checking linger

    spawnEnemyBullet(
      nearWorld,
      640,
      180,
      Math.PI / 2,
      200,
      ENEMY_BULLET_RADII.silk_bolus,
      'silk_bolus',
      baseAttack(),
      6.5,
      undefined,
      undefined,
      false,
      'spider_weaver',
      undefined,
      { kind: 'hang_mine', triggerAt: 0.42, auxDuration: 1.25 }
    );

    const nb = nearWorld.enemyBullets[0];
    stepBullets(nearWorld, 0.42);
    expect(nb.lifetime).toBeLessThanOrEqual(0.25 + DT);
    stepBullets(nearWorld, 0.32);
    expect(nb.active).toBe(false);
  });

  it('boomerang stalls inside arenaBounds, reverses along opposite vector, and downgrades under bulletsReturn', () => {
    const world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 100;
    const speed = 260;

    // Launch toward the right wall from near the right edge so it triggers early in-bounds stall
    spawnEnemyBullet(
      world,
      world.arenaBounds.maxX - 90,
      360,
      0,
      speed,
      ENEMY_BULLET_RADII.bone_lance,
      'bone_lance',
      baseAttack(true),
      4.5,
      undefined,
      undefined,
      false,
      'hell_gargoyle',
      undefined,
      { kind: 'boomerang', triggerAt: 0.78, auxDuration: 0.35, speedMult: 0.62 }
    );

    const b = world.enemyBullets[0];
    expect(b.kinematic).toBe('boomerang');
    expect(formatEnemyBulletSource(b)).toBe('hell_gargoyle.shot.boomerang');

    // Should hit the 24px wall margin and stall inside bounds well before 0.78s
    stepBullets(world, 0.35);
    expect(b.kinStage).toBe(1);
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);
    expect(b.x).toBeLessThanOrEqual(world.arenaBounds.maxX - 16);
    expect(b.x).toBeGreaterThanOrEqual(world.arenaBounds.minX + 16);

    // Move player vertically to ensure return does NOT re-aim at player
    world.player.x = 300;
    world.player.y = 620;
    stepBullets(world, 0.4);
    expect(b.kinStage).toBe(2);
    const expectedRetSpd = speed * ENEMY_BULLET_SPEED_MULT * 0.62;
    expect(b.vx).toBeCloseTo(-expectedRetSpd, 2);
    expect(b.vy).toBeCloseTo(0, 4);

    // FlightRules.bulletsReturn exclusion: auto-downgrades boomerang to linear
    const returnWorld = createInitialWorldState();
    returnWorld.activeEncounter = {
      act: 2,
      nodeType: 'skirmish',
      flight: { bulletsReturn: true },
    } as NonNullable<typeof returnWorld.activeEncounter>;

    spawnEnemyBullet(
      returnWorld,
      640,
      200,
      Math.PI / 2,
      260,
      ENEMY_BULLET_RADII.bone_lance,
      'bone_lance',
      baseAttack(true),
      4.2,
      undefined,
      undefined,
      false,
      'hell_gargoyle',
      undefined,
      { kind: 'boomerang', triggerAt: 0.78, auxDuration: 0.35, speedMult: 0.62 }
    );

    const rb = returnWorld.enemyBullets[0];
    expect(rb.kinematic).toBe('linear');
    expect(rb.kinDowngraded).toBe(true);
    expect(returnWorld.metrics.kinematicDowngraded).toBe(1);
  });

  it('enforces per-kinematic caps and high-density downgrade without dropping shots', () => {
    // Per-kinematic cap: 8 lazy_seekers -> 6 seekers + 2 linear downgraded shots
    const capWorld = createInitialWorldState();
    for (let i = 0; i < 8; i += 1) {
      spawnEnemyBullet(
        capWorld,
        300 + i * 40,
        200,
        Math.PI / 2,
        240,
        ENEMY_BULLET_RADII.crystal_fang,
        'crystal_fang',
        baseAttack(),
        4.0,
        undefined,
        undefined,
        false,
        'spider_fang',
        undefined,
        { kind: 'lazy_seeker', triggerAt: 0.65, turnRate: 1.9, turnBudget: 0.85 }
      );
    }

    const active = capWorld.enemyBullets.filter((eb) => eb.active);
    expect(active.length).toBe(8);
    expect(active.filter((eb) => eb.kinematic === 'lazy_seeker').length).toBe(6);
    expect(active.filter((eb) => eb.kinematic === 'linear' && eb.kinDowngraded).length).toBe(2);
    expect(capWorld.metrics.kinematicDowngraded).toBe(2);

    // High-density downgrade: at >= 110 active bullets, lazy_seeker/hang_mine/boomerang downgrade to linear,
    // while rail_accel stays allowed up to 140
    const denseWorld = createInitialWorldState();
    for (let i = 0; i < 110; i += 1) {
      spawnEnemyBullet(
        denseWorld,
        200 + (i % 20) * 30,
        150 + Math.floor(i / 20) * 20,
        Math.PI / 2,
        180,
        ENEMY_BULLET_RADII.crimson_orb,
        'crimson_orb',
        baseAttack(),
        5.0
      );
    }
    expect(denseWorld.activeEnemyBulletCount).toBe(110);

    for (const kind of ['lazy_seeker', 'hang_mine', 'boomerang'] as const) {
      spawnEnemyBullet(
        denseWorld,
        640,
        200,
        Math.PI / 2,
        220,
        ENEMY_BULLET_RADII.bone_lance,
        'bone_lance',
        baseAttack(),
        5.0,
        undefined,
        undefined,
        false,
        'hell_gargoyle',
        undefined,
        { kind, triggerAt: 0.5, auxDuration: 0.5, speedMult: 0.62, turnRate: 1.9, turnBudget: 0.85 }
      );
    }
    expect(denseWorld.metrics.kinematicDowngraded).toBe(3);

    // rail_accel is still allowed between 110 and 139 active bullets
    spawnEnemyBullet(
      denseWorld,
      640,
      200,
      Math.PI / 2,
      220,
      ENEMY_BULLET_RADII.magenta_needle,
      'magenta_needle',
      baseAttack(),
      5.0,
      undefined,
      undefined,
      false,
      'siamese_sniper',
      undefined,
      { kind: 'rail_accel', triggerAt: 0.38, initialSpeedMult: 0.42, speedMult: 2.05 }
    );
    const railBullet = denseWorld.enemyBullets[113];
    expect(railBullet.kinematic).toBe('rail_accel');
    expect(railBullet.kinDowngraded).toBe(false);
  });

  it('keeps all 4 non-boss kinematics clearable by Propwash Chaff (ORD-R2)', () => {
    const world = createInitialWorldState();
    const specs = [
      {
        style: 'magenta_needle' as const,
        owner: 'siamese_sniper' as const,
        spec: { kind: 'rail_accel' as const, triggerAt: 0.38, initialSpeedMult: 0.42, speedMult: 2.05 },
      },
      {
        style: 'crystal_fang' as const,
        owner: 'spider_fang' as const,
        spec: { kind: 'lazy_seeker' as const, triggerAt: 0.65, turnRate: 1.9, turnBudget: 0.85 },
      },
      {
        style: 'silk_bolus' as const,
        owner: 'spider_weaver' as const,
        spec: { kind: 'hang_mine' as const, triggerAt: 0.42, auxDuration: 1.25 },
      },
      {
        style: 'bone_lance' as const,
        owner: 'hell_gargoyle' as const,
        spec: { kind: 'boomerang' as const, triggerAt: 0.78, auxDuration: 0.35, speedMult: 0.62 },
      },
    ];

    for (const item of specs) {
      spawnEnemyBullet(
        world,
        640,
        360,
        Math.PI / 2,
        240,
        ENEMY_BULLET_RADII[item.style],
        item.style,
        baseAttack(item.style === 'bone_lance'),
        5.0,
        undefined,
        undefined,
        false,
        item.owner,
        undefined,
        item.spec
      );
    }
    expect(world.activeEnemyBulletCount).toBe(4);

    const chaff = createDefaultPlayerBullet();
    chaff.active = true;
    chaff.x = 640;
    chaff.y = 360;
    chaff.radius = 40;
    chaff.isShrapnel = false;
    chaff.chaffClearCap = 6;
    chaff.chaffClearChance = 1.0; // deterministic guaranteed clear
    chaff.chaffClearedCount = 0;

    clearEnemyBulletsWithChaff(world, chaff);
    expect(world.activeEnemyBulletCount).toBe(0);
    expect(chaff.chaffClearedCount).toBe(4);
  });

  it('excludes rail_accel, hang_mine, and boomerang from ricochet_walls bounty while allowing heavy linear bounces', () => {
    const world = createInitialWorldState();
    world.activeBounty = {
      mutators: ['ricochet_walls'],
      scaling: {},
      contract: { mutatorId: 'ricochet_walls' },
    };

    const blockedSpecs = [
      { kind: 'rail_accel' as const, triggerAt: 0.38, initialSpeedMult: 0.42, speedMult: 2.05 },
      { kind: 'hang_mine' as const, triggerAt: 0.42, auxDuration: 1.25 },
      { kind: 'boomerang' as const, triggerAt: 0.78, auxDuration: 0.35, speedMult: 0.62 },
    ];
    for (const spec of blockedSpecs) {
      spawnEnemyBullet(
        world,
        640,
        240,
        Math.PI / 2,
        220,
        ENEMY_BULLET_RADII.bone_lance,
        'bone_lance',
        baseAttack(true),
        5.0,
        undefined,
        undefined,
        false,
        'hell_gargoyle',
        undefined,
        spec
      );
    }
    spawnEnemyBullet(
      world,
      640,
      240,
      Math.PI / 2,
      220,
      ENEMY_BULLET_RADII.bone_lance,
      'bone_lance',
      baseAttack(true),
      5.0,
      undefined,
      undefined,
      false,
      'hell_gargoyle'
    );

    expect(world.enemyBullets[0].bouncesRemaining).toBe(0);
    expect(world.enemyBullets[1].bouncesRemaining).toBe(0);
    expect(world.enemyBullets[2].bouncesRemaining).toBe(0);
    expect(world.enemyBullets[3].bouncesRemaining).toBe(1);
  });
});
