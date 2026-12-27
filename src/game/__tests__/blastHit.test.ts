import { beforeEach, describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createInitialWorldState, type EngineWorldState, type EnemyUnit } from '../engineState';
import { createStarterBarrel } from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { createModuleItem, MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { updatePlayerBullets } from '../ordnance/updateBullets';
import type { ModuleArchetypeId } from '../types';
import { rebuildEnemySpatialGrid } from '../world/enemyQueries';

const DT = 1 / 60;
const MINE_DAMAGE = MODULE_BLUEPRINTS.clockwork_mine.baseDamage!;

describe('blasts are direct hits', () => {
  let world: EngineWorldState;
  beforeEach(() => {
    world = createInitialWorldState();
  });

  function addEnemy(x: number, y: number, radius = 24): EnemyUnit {
    const enemy = {
      id: world.enemies.length + 1, kind: 'void_tuxedo', level: 1, x, y, vx: 0, vy: 0, angle: 0, radius,
      hp: 1e6, maxHp: 1e6, armor: 0, maxArmor: 0, armorBrokenTimer: 0, igniteTimer: 0, igniteDps: 0,
      scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, hitFlash: 0, isElite: false,
    } as unknown as EnemyUnit;
    world.enemies.push(enemy);
    return enemy;
  }

  /** Fires from (300, 400) to the right, aiming Siren at (450, 400), and flies until everything is over. */
  function fire(critChance: number, ...ids: ModuleArchetypeId[]) {
    const slots = ids.map((id) => createModuleItem(id));
    const node = compileBarrelPlan({ ...createStarterBarrel('terrier'), slotCount: 8, slots }).blocks[0].rootNodes[0];
    // Crit chance is capped at 0.92, so the tests that need a crit use a crowd or set the shot's own
    node.critChance = critChance;
    world.player.aimTargetX = 450;
    world.player.aimTargetY = 400;
    emitCastNode(world, node, 300, 400, 0, 1, -1, () => {});
    if (critChance > 0) for (const b of world.playerBullets) if (b.active) b.critChance = 1;
    for (let t = 0; t < 6; t += DT) {
      world.totalTime += DT;
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, DT, () => {});
    }
  }
  const taken = (e: EnemyUnit) => e.maxHp - e.hp;

  it('gives everything a mine catches the crit, Charge and Ignite of the gun', () => {
    const caught = [addEnemy(450, 400), addEnemy(420, 450), addEnemy(420, 350)];
    fire(1, 'clockwork_mine');
    const crit = taken(caught[0]);
    expect(crit).toBeGreaterThan(MINE_DAMAGE);
    expect(caught.map(taken)).toEqual([crit, crit, crit]);

    world = createInitialWorldState();
    const charged = [addEnemy(450, 400), addEnemy(420, 450), addEnemy(420, 350)];
    fire(0, 'voltaic_choke', 'clockwork_mine');
    expect(charged.map((e) => e.chargeStacks)).toEqual([1, 1, 1]);
  });

  it('always hits the enemy that trips the mine, however big it is', () => {
    const boss = addEnemy(600, 400, 170);
    fire(0, 'clockwork_mine');
    expect(taken(boss)).toBe(MINE_DAMAGE);
  });

  it('fires links once per blast, however many enemies it hits', () => {
    for (let i = 0; i < 6; i += 1) addEnemy(440, 375 + i * 10);
    fire(1, 'clockwork_mine', 'on_crit_trigger', 'siren_torpedo');
    expect(world.stageShotsByProjectile.siren).toBe(1);
  });

  it('marks everything in a new Gravity Vortex, not only what the shot touched', () => {
    const touched = addEnemy(450, 400);
    const beside = addEnemy(450, 490);
    fire(0, 'voltaic_choke', 'gravity_vortex');
    expect([touched.chargeStacks, beside.chargeStacks]).toEqual([1, 1]);
  });

  it.each(['clockwork_mine', 'siren_torpedo', 'prism_beam'] as const)('chains once per shot from %s', (gun) => {
    const near = addEnemy(450, 400);
    const far = addEnemy(450, 590);
    fire(0, 'voltaic_choke', gun);
    expect(taken(near)).toBeGreaterThan(0);
    expect(taken(far)).toBe(Math.round(taken(near) * 0.78));
    // The jump is secondary damage, so it does not Charge (ORD-R12)
    expect(far.chargeStacks ?? 0).toBe(0);
  });
});
