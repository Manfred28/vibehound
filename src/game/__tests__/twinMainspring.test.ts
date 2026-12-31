import { beforeEach, describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import {
  clearWorldPools,
  createInitialWorldState,
  MAX_VORTEX_ZONES,
  spawnVortexZone,
  type EngineWorldState,
  type EnemyUnit,
} from '../engineState';
import { createStarterBarrel } from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { updateFireZonesAndStatus } from '../ordnance/enemyStatusTick';
import { createModuleItem, MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { updatePlayerBullets } from '../ordnance/updateBullets';
import type { ModuleArchetypeId } from '../types';
import { rebuildEnemySpatialGrid } from '../world/enemyQueries';

const DT = 1 / 60;
const MINE_DAMAGE = MODULE_BLUEPRINTS.clockwork_mine.baseDamage!;

describe('Twin Mainspring', () => {
  let world: EngineWorldState;
  beforeEach(() => {
    world = createInitialWorldState();
    world.ownedRelicIds.add('twin_mainspring');
  });

  function addEnemy(x: number, y: number, hp = 1e6): EnemyUnit {
    const enemy = {
      id: world.enemies.length + 1, kind: 'void_tuxedo', level: 1, x, y, vx: 0, vy: 0, angle: 0, radius: 24,
      hp, maxHp: hp, armor: 0, maxArmor: 0, armorBrokenTimer: 0, igniteTimer: 0, igniteDps: 0,
      scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, hitFlash: 0, isElite: false,
    } as unknown as EnemyUnit;
    world.enemies.push(enemy);
    return enemy;
  }

  function fly(sec: number, onDeath: (e: EnemyUnit) => void = () => {}): void {
    for (let t = 0; t < sec; t += DT) {
      world.totalTime += DT;
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, DT, onDeath);
      updateFireZonesAndStatus(world, DT, onDeath);
    }
  }

  function fire(...ids: ModuleArchetypeId[]): void {
    const slots = ids.map((id) => createModuleItem(id));
    const node = compileBarrelPlan({ ...createStarterBarrel('terrier'), slotCount: 8, slots }).blocks[0].rootNodes[0];
    node.critChance = 0;
    emitCastNode(world, node, 300, 400, 0, 1, -1, () => {});
  }

  const taken = (e: EnemyUnit) => e.maxHp - e.hp;
  const open = () => world.vortexZones.filter((z) => z.active);
  const openVortex = () => spawnVortexZone(world, 400, 300, 100, 40, 200, 0, 2, false);

  it('makes a mine blow up a second time at half strength, once', () => {
    const cat = addEnemy(450, 400);
    fire('clockwork_mine');
    fly(6);
    expect(taken(cat)).toBe(MINE_DAMAGE * 1.5);

    world = createInitialWorldState();
    const without = addEnemy(450, 400);
    fire('clockwork_mine');
    fly(6);
    expect(taken(without)).toBe(MINE_DAMAGE);
  });

  it('fires no links from the second blast and gives it no Charge', () => {
    const cat = addEnemy(450, 400);
    fire('voltaic_choke', 'clockwork_mine');
    for (let i = 0; i < 300 && world.mineEchoes.length === 0; i += 1) fly(DT);
    const afterFirst = taken(cat);
    expect(cat.chargeStacks).toBe(1);
    fly(0.5);
    expect(taken(cat)).toBeGreaterThan(afterFirst);
    expect(cat.chargeStacks).toBe(1);
  });

  it('reports a kill by the second blast exactly once', () => {
    const cat = addEnemy(450, 400, MINE_DAMAGE + 1);
    const killed: number[] = [];
    fire('clockwork_mine');
    fly(6, (e) => killed.push(e.id));
    expect(killed).toEqual([cat.id]);
  });

  it('opens a vortex a second time for half as long and half as strong, never a third', () => {
    openVortex();
    fly(2.1);
    expect(open()).toHaveLength(1);
    expect(open()[0]).toMatchObject({ isSecond: true, dps: 20, pullSpeed: 100, duration: 1 });
    fly(1.1);
    expect(open()).toHaveLength(0);
  });

  it('gives up a second vortex before one the player fired', () => {
    openVortex();
    fly(2.1);
    for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) openVortex();
    expect(open()).toHaveLength(MAX_VORTEX_ZONES);
    expect(open().some((z) => z.isSecond)).toBe(false);
  });

  it('leaves nothing behind for the next fight', () => {
    addEnemy(450, 400);
    fire('clockwork_mine');
    for (let i = 0; i < 300 && world.mineEchoes.length === 0; i += 1) fly(DT);
    expect(world.mineEchoes).toHaveLength(1);
    clearWorldPools(world);
    expect(world.mineEchoes).toHaveLength(0);
  });
});
