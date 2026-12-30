import { describe, expect, it } from 'vitest';
import { calicoBomberHandler } from '../enemies/act1SkyArmada';
import { lightOracleBirmanHandler } from '../enemies/eternalLightCelestials';
import type { EnemyBehaviorContext } from '../enemies/types';
import { updateHaloMines } from '../engine/hazardsSystem';
import {
  createInitialWorldState,
  PLAYER_HITBOX_RADIUS,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { getCanonicalEnemyHp } from '../enemies/scaling';

function spawnCalico(world: EngineWorldState): {
  mob: EnemyUnit;
  ctx: EnemyBehaviorContext;
} {
  const init = calicoBomberHandler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp('calico_bomber', 1, false, false);
  const mob: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: 'calico_bomber',
    radius: calicoBomberHandler.getRadius(false, false),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 1,
    scoreValue: calicoBomberHandler.getScoreValue(false, false),
    fireCooldown: 0,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 0.05,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    ...init,
    x: WORLD_W * 0.5,
    y: 180,
    targetX: WORLD_W * 0.5,
    targetY: 180,
  };
  world.enemies.push(mob);
  world.player.x = WORLD_W * 0.5;
  world.player.y = 460;
  world.player.vx = 0;
  world.player.vy = 0;
  world.player.invulnTimer = 0;
  const ctx: EnemyBehaviorContext = {
    world,
    spawnEnemy: () => undefined,
    spawnPhysicalLoot: () => {},
  };
  return { mob, ctx };
}

function spawnOracleBirman(world: EngineWorldState): {
  mob: EnemyUnit;
  ctx: EnemyBehaviorContext;
} {
  const init = lightOracleBirmanHandler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp('light_oracle_birman', 3, false, false);
  const mob: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: 'light_oracle_birman',
    radius: lightOracleBirmanHandler.getRadius(false, false),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 7,
    scoreValue: lightOracleBirmanHandler.getScoreValue(false, false),
    fireCooldown: 0,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 0.05,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    bossStepIndex: 0,
    ...init,
    x: WORLD_W * 0.5,
    y: 180,
    targetX: WORLD_W * 0.5,
    targetY: 180,
  };
  world.enemies.push(mob);
  world.player.x = WORLD_W * 0.5;
  world.player.y = 460;
  world.player.vx = 0;
  world.player.vy = 0;
  world.player.invulnTimer = 0;
  const ctx: EnemyBehaviorContext = {
    world,
    spawnEnemy: () => undefined,
    spawnPhysicalLoot: () => {},
  };
  return { mob, ctx };
}

describe('Calico Bomber Yarn-Snare Ring', () => {
  it('spawns with braided yarn_snare visual style, a small center safe zone, and a larger initial safe opening', () => {
    const world = createInitialWorldState();
    const { mob, ctx } = spawnCalico(world);

    calicoBomberHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);

    expect(world.haloMines).toHaveLength(1);
    const mine = world.haloMines[0];
    expect(mine.ownerKind).toBe('calico_bomber');
    expect(mine.visualStyle).toBe('yarn_snare');
    expect(mine.direction ?? 'expand').toBe('expand');
    expect(mine.centerSafeRadius).toBeDefined();
    expect(mine.centerSafeRadius!).toBeGreaterThanOrEqual(20);
    // Initial ring radius clears the center safe zone, ring half-thickness, and player hitbox
    expect(mine.currentRadius).toBeGreaterThanOrEqual(
      mine.centerSafeRadius! + mine.ringThickness * 0.5 + PLAYER_HITBOX_RADIUS
    );
    expect(mine.gapHalfAngle).toBeGreaterThan(0.62);
  });

  it('keeps a player tucked inside the center safe zone completely unharmed as the ring expands', () => {
    const world = createInitialWorldState();
    const { mob, ctx } = spawnCalico(world);

    calicoBomberHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);
    const mine = world.haloMines[0];
    const safeR = mine.centerSafeRadius!;

    // Place Barnaby inside the center safe eye (even near its edge, on the solid-wall side)
    const wallAngle = mine.gapAngle + Math.PI;
    world.player.x = mine.x + Math.cos(wallAngle) * (safeR - 2);
    world.player.y = mine.y + Math.sin(wallAngle) * (safeR - 2);

    let hits = 0;
    for (let step = 0; step < 180; step += 1) {
      updateHaloMines(world, 1 / 60, () => {
        hits += 1;
      });
    }

    expect(hits).toBe(0);
    expect(world.haloMines).toHaveLength(0);
  });

  it('lets a player thread the walkable notch safely while clipping the solid wall outside the center', () => {
    const world = createInitialWorldState();
    const { mob, ctx } = spawnCalico(world);

    calicoBomberHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);
    const mine = world.haloMines[0];

    // Inside the walkable notch at mid-radius: 0 hits
    world.player.x = mine.x + Math.cos(mine.gapAngle) * 95;
    world.player.y = mine.y + Math.sin(mine.gapAngle) * 95;
    let notchHits = 0;
    for (let step = 0; step < 180; step += 1) {
      updateHaloMines(world, 1 / 60, () => {
        notchHits += 1;
      });
    }
    expect(notchHits).toBe(0);

    // Spawn a second snare and stand on the solid wall side at mid-radius: must hit
    mob.fireCooldown = 0;
    calicoBomberHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);
    const mine2 = world.haloMines[0];
    const wallAngle = mine2.gapAngle + Math.PI;
    world.player.x = mine2.x + Math.cos(wallAngle) * 95;
    world.player.y = mine2.y + Math.sin(wallAngle) * 95;
    let wallHits = 0;
    for (let step = 0; step < 180; step += 1) {
      updateHaloMines(world, 1 / 60, () => {
        wallHits += 1;
      });
    }
    expect(wallHits).toBeGreaterThan(0);
  });
});

describe('Oracle Birman Imploding Halo-Mine (as an ace)', () => {
  it('spawns wide around Barnaby with implode direction and collapses inward until minRadius', () => {
    const world = createInitialWorldState();
    const { mob, ctx } = spawnOracleBirman(world);
    mob.isMiniboss = true;

    lightOracleBirmanHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);

    expect(world.haloMines).toHaveLength(1);
    const mine = world.haloMines[0];
    expect(mine.ownerKind).toBe('light_oracle_birman');
    expect(mine.direction).toBe('implode');
    expect(mine.visualStyle).toBe('halo');
    expect(mine.currentRadius).toBe(mine.maxRadius);
    expect(mine.currentRadius).toBeGreaterThanOrEqual(180);
    expect(mine.minRadius).toBeLessThan(mine.currentRadius);

    const startR = mine.currentRadius;
    // Advance past telegraph and confirm radius shrinks
    for (let step = 0; step < 60; step += 1) {
      updateHaloMines(world, 1 / 60, () => {});
    }
    expect(world.haloMines).toHaveLength(1);
    expect(world.haloMines[0].currentRadius).toBeLessThan(startR);

    // Finish collapsing and confirm cleanup
    for (let step = 0; step < 120; step += 1) {
      updateHaloMines(world, 1 / 60, () => {});
    }
    expect(world.haloMines).toHaveLength(0);
  });

  it('lets a player slip out through the escape notch safely while clipping the collapsing wall', () => {
    const world = createInitialWorldState();
    const { mob, ctx } = spawnOracleBirman(world);
    mob.isMiniboss = true;

    lightOracleBirmanHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);
    const mine = world.haloMines[0];

    // Positioned along the escape notch at mid-radius: 0 hits as the ring collapses past
    world.player.x = mine.x + Math.cos(mine.gapAngle) * 110;
    world.player.y = mine.y + Math.sin(mine.gapAngle) * 110;
    let notchHits = 0;
    for (let step = 0; step < 180; step += 1) {
      updateHaloMines(world, 1 / 60, () => {
        notchHits += 1;
      });
    }
    expect(notchHits).toBe(0);
    expect(world.haloMines).toHaveLength(0);

    // Spawn a second imploding halo and stand on the solid wall side inside the ring: must hit
    mob.fireCooldown = 0;
    mob.bossStepIndex = 0;
    lightOracleBirmanHandler.update(mob, ctx, 1 / 60, Math.PI / 2, true);
    const mine2 = world.haloMines[0];
    const wallAngle = mine2.gapAngle + Math.PI;
    world.player.x = mine2.x + Math.cos(wallAngle) * 110;
    world.player.y = mine2.y + Math.sin(wallAngle) * 110;
    let wallHits = 0;
    for (let step = 0; step < 180; step += 1) {
      updateHaloMines(world, 1 / 60, () => {
        wallHits += 1;
      });
    }
    expect(wallHits).toBeGreaterThan(0);
  });
});
