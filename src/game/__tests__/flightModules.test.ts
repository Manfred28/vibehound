import { beforeEach, describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout } from '../chainReadout';
import { createInitialWorldState, type EngineWorldState, type EnemyUnit, type PlayerBullet } from '../engineState';
import { BOOMERANG_TURN_POWER } from '../ordnance/boomerangFlight';
import { createStarterBarrel } from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { MAX_PLANE_ORBITERS, PLANE_ORBIT_RADIUS, PLANE_ORBIT_SEC } from '../ordnance/orbitFlight';
import { updatePlayerBullets } from '../ordnance/updateBullets';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { rebuildEnemySpatialGrid } from '../world/enemyQueries';

const DT = 1 / 60;

function barrelOf(...ids: ModuleArchetypeId[]): BarrelState {
  const slots = ids.map((id) => createModuleItem(id));
  return { ...createStarterBarrel('terrier'), slotCount: 8, slots: [...slots, ...Array(8 - slots.length).fill(null)] };
}
const compile = (...ids: ModuleArchetypeId[]) => compileBarrelPlan(barrelOf(...ids));
const warningsOf = (...ids: ModuleArchetypeId[]) =>
  buildPlainLanguageChainReadout(compile(...ids), barrelOf(...ids)).warnings;

describe('Orbit, Boomerang and In-Flight', () => {
  let world: EngineWorldState;
  beforeEach(() => {
    world = createInitialWorldState();
    world.player.x = 600;
    world.player.y = 400;
  });

  const live = () => world.playerBullets.filter((b) => b.active);
  function fire(...ids: ModuleArchetypeId[]): PlayerBullet {
    const node = compile(...ids).blocks[0].rootNodes[0];
    node.critChance = 0;
    emitCastNode(world, node, world.player.x, world.player.y, 0, 1, -1, () => {});
    return live()[0];
  }
  function fly(sec: number, each: () => void = () => {}) {
    for (let t = 0; t < sec; t += DT) {
      world.totalTime += DT;
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, DT, () => {});
      each();
    }
  }
  function addEnemy(x: number, y: number): EnemyUnit {
    const enemy = {
      id: world.enemies.length + 1, kind: 'void_tuxedo', level: 1, x, y, vx: 0, vy: 0, angle: 0, radius: 24,
      hp: 1e6, maxHp: 1e6, armor: 0, maxArmor: 0, armorBrokenTimer: 0, igniteTimer: 0, igniteDps: 0,
      scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, hitFlash: 0, isElite: false,
    } as unknown as EnemyUnit;
    world.enemies.push(enemy);
    return enemy;
  }

  it('circles the plane with no gun before it, and links to the gun before it otherwise', () => {
    const alone = compile('orbit_gimbal', 'rivet_bolt');
    expect(alone.blocks[0].rootNodes[0]).toMatchObject({ orbits: true, triggers: [] });
    const linked = compile('rivet_bolt', 'orbit_gimbal', 'rail_slug');
    expect(linked.blocks).toHaveLength(1);
    expect(linked.blocks[0].rootNodes[0].orbits).toBe(false);
    expect(linked.blocks[0].rootNodes[0].triggers[0]).toMatchObject({ type: 'orbit', payload: { orbits: true } });
  });

  it('follows the plane, then flies off at the nearest enemy', () => {
    const b = fire('orbit_gimbal', 'rivet_bolt');
    fly(1, () => {
      world.player.x += 2;
    });
    // The plane moved after the shot did, by one step
    expect(Math.hypot(b.x - world.player.x, b.y - world.player.y)).toBeCloseTo(PLANE_ORBIT_RADIUS, -1);
    const enemy = addEnemy(world.player.x, 60);
    fly(PLANE_ORBIT_SEC);
    expect(enemy.hp).toBe(1e6 - b.damage);
    expect(b.active).toBe(false);
  });

  it('spends pierce per hit, and hits the same enemy again for half', () => {
    const enemy = addEnemy(world.player.x + PLANE_ORBIT_RADIUS, world.player.y);
    enemy.radius = 90;
    const b = fire('orbit_gimbal', 'rail_slug');
    const { pierce, damage } = b;
    expect(pierce).toBeGreaterThan(0);
    const hits: number[] = [];
    let hp = enemy.hp;
    fly(1.4, () => {
      if (enemy.hp < hp) hits.push(hp - enemy.hp);
      hp = enemy.hp;
    });
    expect(hits).toHaveLength(2);
    expect(hits[1]).toBeLessThan(hits[0] * 0.6);
    expect(b.pierce).toBe(pierce - 2);
    expect(b.damage).toBe(damage);
  });

  it('sends the oldest orbiter off early when the circle is full', () => {
    const first = fire('orbit_gimbal', 'rivet_bolt');
    for (let i = 0; i < MAX_PLANE_ORBITERS; i += 1) {
      fly(DT);
      fire('orbit_gimbal', 'rivet_bolt');
    }
    expect(live()).toHaveLength(MAX_PLANE_ORBITERS + 1);
    expect(live().filter((b) => b.orbitDetached)).toEqual([first]);
  });

  it('carries linked shots around their carrier and lets go when it is gone', () => {
    fire('rail_slug', 'orbit_gimbal', 'rivet_bolt');
    const [carrier, rider] = live();
    expect(rider.orbitCarrier).toBe(carrier);
    fly(0.2);
    expect(Math.hypot(rider.x - carrier.x, rider.y - carrier.y)).toBeLessThan(70);
    fly(2);
    expect(rider.orbitDetached || !rider.active).toBe(true);
    fly(3);
    expect(live()).toHaveLength(0);
    expect(world.activePlayerBulletCount).toBe(0);
  });

  it('shares one charge among the shots of a volley', () => {
    fire('twin_barrel', 'rivet_bolt', 'orbit_gimbal', 'rail_slug');
    const riders = live().filter((b) => b.orbitCarrier);
    expect(riders.map((b) => b.visualPower)).toEqual([0.5, 0.5]);
  });

  it('throws a caught boomerang back out, for the price of a hit', () => {
    const enemy = addEnemy(900, 400);
    const b = fire('boomerang_vane', 'rivet_bolt');
    const damage = b.damage;
    fly(8);
    const afterTurn = Math.round(damage * BOOMERANG_TURN_POWER);
    expect(enemy.maxHp - enemy.hp).toBe(damage + Math.round(afterTurn * BOOMERANG_TURN_POWER));
    expect(live()).toHaveLength(0);
  });

  it('throws a dodged boomerang again: a second hit, weaker, then it is over', () => {
    const enemy = addEnemy(900, 400);
    const b = fire('boomerang_vane', 'rivet_bolt');
    const damage = b.damage;
    const hits: number[] = [];
    let hp = enemy.hp;
    fly(8, () => {
      if (b.boomerangReturning) world.player.y = 600;
      if (enemy.hp < hp) hits.push(hp - enemy.hp);
      hp = enemy.hp;
    });
    expect(hits).toEqual([damage, Math.round(damage * BOOMERANG_TURN_POWER)]);
    expect(live()).toHaveLength(0);
  });

  it('fires the next gun in flight, up to 3 times', () => {
    fire('rivet_bolt', 'in_flight_trigger', 'rail_slug');
    let payloads = 0;
    const seen = new Set<number>();
    fly(1.3, () => {
      for (const b of live()) {
        if (b.projectileType !== 'pierce' || seen.has(b.serial)) continue;
        seen.add(b.serial);
        payloads += 1;
      }
    });
    expect(payloads).toBe(3);
  });

  it('lets Chaff circle the plane, still clearing no more bullets than its own limits', () => {
    expect(warningsOf('orbit_gimbal', 'chaff_canister')).toEqual([]);
    const chaff = fire('orbit_gimbal', 'chaff_canister');
    const cap = chaff.chaffClearCap;
    expect(cap).toBe(4);
    // Every slot holds an enemy bullet sitting on the canister, refilled as they are cleared
    let cleared = 0;
    fly(2, () => {
      for (const eb of world.enemyBullets.slice(0, 3)) {
        if (!eb.active) world.activeEnemyBulletCount += 1;
        Object.assign(eb, { active: true, x: chaff.x, y: chaff.y, radius: 6, style: 'standard', chaffImmuneTimer: 0 });
      }
      cleared = chaff.chaffClearedCount;
    });
    expect(Math.hypot(chaff.x - world.player.x, chaff.y - world.player.y)).toBeCloseTo(PLANE_ORBIT_RADIUS, -1);
    expect(cleared).toBe(cap);
    // Other guns on the circle never touch enemy bullets
    fire('orbit_gimbal', 'rivet_bolt');
    expect(live().filter((b) => b.projectileType !== 'chaff').map((b) => b.chaffClearCap)).toEqual([0]);
  });

  it('says so when a module does nothing for a gun (ORD-R10)', () => {
    expect(warningsOf('orbit_gimbal', 'prism_beam')[0]).toContain('Does nothing for Prism Beam');
    expect(warningsOf('boomerang_vane', 'chaff_canister')[0]).toContain('Does nothing for');
    expect(warningsOf('boomerang_vane', 'clockwork_mine')[0]).toContain('Does nothing for');
    expect(warningsOf('prism_beam', 'in_flight_trigger', 'rivet_bolt')[0]).toContain('Does nothing after Prism Beam');
    expect(warningsOf('rivet_bolt', 'orbit_gimbal')[0]).toContain('has no gun after it');
    expect(warningsOf('rivet_bolt', 'orbit_gimbal', 'rail_slug')).toEqual([]);
  });

  it('never leaks bullets, whatever the modules are combined with', () => {
    addEnemy(850, 400);
    const guns: ModuleArchetypeId[] = [
      'rivet_bolt', 'flak_canister', 'incendiary_flare', 'clockwork_mine', 'gravity_vortex', 'ball_lightning',
      'glacial_pincer', 'vitriol_ampoule', 'blight_wasp', 'chaff_canister', 'sawtooth_disc', 'prism_beam', 'siren_torpedo',
    ];
    for (const gun of guns) {
      for (const link of ['orbit_gimbal', 'in_flight_trigger'] as const) {
        fire('orbit_gimbal', 'boomerang_vane', gun, link, 'rivet_bolt');
        fire('boomerang_vane', 'ricochet_fins', gun, link, 'orbit_gimbal', gun);
        fly(14);
        expect(live().map((b) => b.projectileType), `${gun} ${link}`).toEqual([]);
        expect(world.activePlayerBulletCount).toBe(0);
      }
    }
  });
});
