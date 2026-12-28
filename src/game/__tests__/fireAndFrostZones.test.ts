import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createModuleItem } from '../catalog';
import { compileBarrelPlan } from '../chainCompiler';
import { createInitialWorldState, type EnemyUnit, type EngineWorldState, rebuildEnemySpatialGrid, spawnFireZone } from '../engineState';
import { spireRadiusScale } from '../ordnance/cryoOrdnance';
import { createStarterBarrel } from '../ordnance/draftPool';
import { updateLivingWeapons } from '../ordnance/livingWeapons';
import { emitCastNode, updateFireZonesAndStatus, updatePlayerBullets } from '../ordnanceCombat';
import type { ModuleArchetypeId } from '../types';

function addEnemy(world: EngineWorldState, id: number, x: number, y: number): EnemyUnit {
  const enemy = {
    id, x, y, kind: 'tabby_scout', level: 1, vx: 0, vy: 0, angle: 0, radius: 22, hp: 5000, maxHp: 5000,
    armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 1, stateTimer: 0, telegraphTimer: 0,
    telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0, napalmTickAccum: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1, spiralAngle: 0, orbitDir: 1,
    targetX: x, targetY: y, scoreValue: 1, dropChance: 0, isElite: false,
  } as EnemyUnit;
  world.enemies.push(enemy);
  return enemy;
}

/** Fires the given modules once from (200, 300) to the right. */
function fire(world: EngineWorldState, mods: ModuleArchetypeId[], upgraded = false): void {
  const slots = mods.map((id) => createModuleItem(id, upgraded));
  const plan = compileBarrelPlan({ ...createStarterBarrel('terrier'), slotCount: slots.length, slots }, [], 1);
  world.castPlan = plan;
  for (const node of plan.blocks[0].rootNodes) emitCastNode(world, node, 200, 300, 0, 1, -1, () => {});
}

function run(world: EngineWorldState, seconds: number): void {
  for (let i = 0; i < seconds * 60; i += 1) {
    rebuildEnemySpatialGrid(world);
    updatePlayerBullets(world, 1 / 60, () => {});
    updateFireZonesAndStatus(world, 1 / 60, () => {});
  }
}

const fires = (world: EngineWorldState) => world.fireZones.filter((z) => z.active);

describe('Napalm Canister, Incendiary Flare+ and Cryo-Spire', () => {
  // 0.5 aims spread dead ahead and is above every crit chance used here
  beforeEach(() => void vi.spyOn(Math, 'random').mockReturnValue(0.5));
  afterEach(() => void vi.restoreAllMocks());

  it('Napalm leaves its fire cloud where it hits and Ignites bystanders', () => {
    const world = createInitialWorldState();
    addEnemy(world, 1, 400, 300);
    const bystander = addEnemy(world, 2, 440, 340);
    fire(world, ['napalm_canister']);
    run(world, 0.7);
    expect(fires(world)).toHaveLength(1);
    expect(fires(world)[0].radius).toBe(84);
    expect(bystander.igniteTimer).toBeGreaterThan(0);
  });

  it('Napalm that hits nothing still lights its cloud at the end of its flight', () => {
    const world = createInitialWorldState();
    fire(world, ['napalm_canister']);
    run(world, 1);
    expect(fires(world)).toHaveLength(1);
  });

  it('only the upgraded Flare leaves a burning patch, and only on a hit', () => {
    const patchesAfter = (upgraded: boolean, withEnemy: boolean): number => {
      const world = createInitialWorldState();
      if (withEnemy) addEnemy(world, 1, 400, 300);
      fire(world, ['incendiary_flare'], upgraded);
      run(world, 1.6);
      return fires(world).length;
    };
    expect(patchesAfter(false, true)).toBe(0);
    expect(patchesAfter(true, true)).toBe(1);
    expect(patchesAfter(true, false)).toBe(0);
  });

  it('the Flare+ patch lasts 2.5s and does not swallow the On-Hit link', () => {
    const world = createInitialWorldState();
    addEnemy(world, 1, 400, 300);
    fire(world, ['incendiary_flare', 'on_hit_trigger', 'cryo_spire'], true);
    run(world, 0.5);
    expect(world.livingWeapons.cryoSpire).not.toBeNull();
    expect(fires(world)[0].duration).toBe(2.5);
    expect(fires(world)[0].hitTriggers ?? []).toHaveLength(0);
    run(world, 2.6);
    expect(fires(world)).toHaveLength(0);
  });

  it('overlapping fires add up in full', () => {
    const burn = (count: number): number => {
      const world = createInitialWorldState();
      const enemy = addEnemy(world, 1, 400, 300);
      for (let i = 0; i < count; i += 1) spawnFireZone(world, 400, 300, 60, 40, 5, false);
      run(world, 2);
      return 5000 - enemy.hp;
    };
    expect(burn(4) / burn(1)).toBeCloseTo(4, 1);
  });

  it('Cryo-Spire plants one living spire; multicast feeds full damage and repeat casts grow it', () => {
    const world = createInitialWorldState();
    addEnemy(world, 1, 500, 300);
    fire(world, ['cryo_spire']);
    const aloneDmg = world.livingWeapons.cryoSpire!.pendingDamage;
    expect(world.livingWeapons.cryoSpire).not.toBeNull();

    const world3 = createInitialWorldState();
    addEnemy(world3, 1, 500, 300);
    fire(world3, ['tri_fan', 'cryo_spire']);
    expect(world3.livingWeapons.cryoSpire!.pendingDamage).toBeGreaterThan(aloneDmg);
  });

  it('feeding Cryo-Spire grows its radius up to +80% and reaches farther enemies', () => {
    const world = createInitialWorldState();
    const far = addEnemy(world, 1, 100, 100);
    fire(world, ['cryo_spire']);
    const spire = world.livingWeapons.cryoSpire!;
    for (let i = 0; i < 20; i += 1) fire(world, ['cryo_spire']);
    expect(spire.radiusBonus).toBeCloseTo(0.8, 3);
    far.x = spire.x;
    far.y = spire.y + 180;
    updateLivingWeapons(world, 0.2);
    expect(far.hp).toBeLessThan(5000);
    expect(spireRadiusScale(6)).toBe(1.5);
    expect(spireRadiusScale(40)).toBe(1.5);
  });

  it('Cryo-Spire pulses Chill everything around it while keeping one living spire', () => {
    const world = createInitialWorldState();
    const near = addEnemy(world, 1, 430, 300);
    const beside = addEnemy(world, 2, 490, 340);
    Object.assign(world.player, { aimTargetX: 430, aimTargetY: 300 });
    for (let i = 0; i < 5; i += 1) fire(world, ['cryo_spire']);
    expect(world.livingWeapons.cryoSpire).not.toBeNull();
    updateLivingWeapons(world, 0.2);
    expect(near.hp).toBeLessThan(5000);
    expect(beside.hp).toBeLessThan(5000);
    expect((beside.rimeStacks ?? 0) + (beside.frozenTimer ?? 0)).toBeGreaterThan(0);
  });
});
