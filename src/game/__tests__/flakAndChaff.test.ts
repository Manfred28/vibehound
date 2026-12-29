import { beforeEach, describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout } from '../chainReadout';
import { WinghoundEngine } from '../engine';
import { createInitialWorldState, spawnEnemyBullet, type EngineWorldState, type EnemyUnit } from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { emitCastNode } from '../ordnance/emitCast';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { updatePlayerBullets } from '../ordnance/updateBullets';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { rebuildEnemySpatialGrid } from '../world/enemyQueries';

installHeadlessBrowserGlobals();

const DT = 1 / 60;

function barrelOf(...ids: ModuleArchetypeId[]): BarrelState {
  const slots = ids.map((id) => createModuleItem(id));
  return { ...createStarterBarrel('terrier'), slotCount: 8, slots: [...slots, ...Array(8 - slots.length).fill(null)] };
}
const compile = (...ids: ModuleArchetypeId[]) => compileBarrelPlan(barrelOf(...ids));

let world: EngineWorldState;
beforeEach(() => {
  world = createInitialWorldState();
  world.player.x = 300;
  world.player.y = 400;
});

const live = (type?: string) => world.playerBullets.filter((b) => b.active && (!type || b.projectileType === type));

function fire(...ids: ModuleArchetypeId[]) {
  const node = compile(...ids).blocks[0].rootNodes[0];
  node.critChance = 0;
  emitCastNode(world, node, world.player.x, world.player.y, 0, 1, -1, () => {});
  return node;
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
function addEnemy(x: number, y: number, radius = 24): EnemyUnit {
  const enemy = {
    id: world.enemies.length + 1, kind: 'void_tuxedo', level: 1, x, y, vx: 0, vy: 0, angle: 0, radius,
    hp: 1e6, maxHp: 1e6, armor: 0, maxArmor: 0, armorBrokenTimer: 0, igniteTimer: 0, igniteDps: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, hitFlash: 0, isElite: false,
  } as unknown as EnemyUnit;
  world.enemies.push(enemy);
  return enemy;
}

describe('Flak Canister', () => {
  it('flies as one shell for 400px, then bursts into its pellets', () => {
    fire('flak_canister');
    expect(live()).toHaveLength(1);
    let burstAt = 0;
    let reach = 0;
    fly(1, () => {
      if (burstAt === 0 && live().length > 1) {
        burstAt = live()[0].x - 300;
        expect(live()).toHaveLength(4);
      }
      for (const b of live()) reach = Math.max(reach, b.x - 300);
    });
    expect(burstAt).toBeGreaterThan(385);
    expect(burstAt).toBeLessThan(440);
    expect(reach).toBeLessThan(540);
    expect(live()).toHaveLength(0);
  });

  it('hits a cat with every pellet, at full damage each', () => {
    const cat = addEnemy(600, 400);
    const node = fire('flak_canister');
    fly(1);
    expect(cat.maxHp - cat.hp).toBe(4 * Math.round(node.damage));
  });

  it('adds pellets for extra shots, and bursts in a circle with 360 Volley', () => {
    fire('twin_barrel', 'flak_canister');
    expect(live()[0].flakPellets).toBe(5);
    world = createInitialWorldState();
    fire('ring_volley', 'flak_canister');
    const pellets = live()[0].flakPellets;
    let angles: number[] = [];
    fly(1, () => {
      if (live().length > 1 && angles.length === 0) angles = live().map((b) => Math.cos(b.angle));
    });
    expect(angles).toHaveLength(pellets);
    expect(Math.min(...angles)).toBeLessThan(-0.45);
  });

  it('gives its pellets the crit, elements, modifiers and links of the gun', () => {
    addEnemy(560, 400);
    const node = fire('cryo_choke', 'pierce_choke', 'flak_canister', 'on_hit_trigger', 'rail_slug');
    let rails = 0;
    let pellet = live()[0];
    fly(0.8, () => {
      pellet = live('flak').find((b) => b.flakPellets === 0) ?? pellet;
      rails = Math.max(rails, live('pierce').length);
    });
    expect(pellet).toMatchObject({ flakPellets: 0, isShrapnel: false, rimeStacksOnHit: node.rimeStacksOnHit });
    expect(node.pierce).toBeGreaterThan(0);
    expect(rails).toBeGreaterThan(0);
  });

  it('fires On-Expire from the pellets only', () => {
    fire('flak_canister', 'on_expire_trigger', 'rail_slug');
    const rails = new Set<number>();
    fly(1.5, () => live('pierce').forEach((b) => rails.add(b.serial)));
    expect(rails.size).toBe(4);
  });
});

describe('Chaff Canister', () => {
  const shotAt = (x: number, y: number) =>
    spawnEnemyBullet(world, x, y, 0, 0, 7, 'crimson_orb', { damage: 5, accuracy: 100, isHeavy: false, isBoss: false });

  it('clears enemy shots anywhere in its cloud, up to its limit', () => {
    for (let i = 0; i < 6; i += 1) shotAt(340, 330 + i * 28);
    shotAt(340, 560);
    fire('chaff_canister');
    fly(0.1);
    const left = world.enemyBullets.filter((b) => b.active);
    expect(left).toHaveLength(7 - 4);
    expect(left.some((b) => b.y > 550)).toBe(true);
  });

  it('takes no turn from the other guns, unless it sets something off or is alone', () => {
    const flags = (...ids: ModuleArchetypeId[]) => compile(...ids).blocks.map((b) => Boolean(b.alongside));
    expect(flags('rivet_bolt', 'chaff_canister')).toEqual([false, true]);
    expect(flags('chaff_canister', 'heavy_brass', 'rivet_bolt')).toEqual([true, false]);
    expect(flags('rivet_bolt', 'chaff_canister', 'on_hit_trigger', 'rail_slug')).toEqual([false, false]);
    expect(flags('chaff_canister')).toEqual([false]);
    expect(compile('rivet_bolt', 'chaff_canister').estimatedDps).toBeGreaterThan(compile('rivet_bolt').estimatedDps);
    const barrel = barrelOf('rivet_bolt', 'chaff_canister');
    expect(buildPlainLanguageChainReadout(compileBarrelPlan(barrel), barrel).hint).toBeNull();
  });

  it('fires next to a gun that keeps its full rate', () => {
    const count = (...ids: ModuleArchetypeId[]) => {
      const map = getActMap(generateRunMap(3), 2);
      const engine = new WinghoundEngine(createHeadlessCanvas(), { onHudUpdate: () => {}, onVictoryReady: () => {}, onGameOver: () => {} });
      const defense = compileFlatDefenseProfile('terrier', [], [], []);
      engine.setAutoFireEnabled(true);
      engine.startEncounter({
        encounter: buildCombatEncounter(map, map.nodes.find((n) => n.type === 'boss')!, 0),
        planeId: 'terrier', currentHull: defense.maxHull, castPlan: compile(...ids), defenseProfile: defense, relicIds: [],
      });
      for (let t = 0; t < 12; t += DT) {
        engine.world.player.hp = engine.world.player.maxHp;
        engine.step(DT);
      }
      return engine.world.stageShotsByProjectile;
    };
    const alone = count('rivet_bolt').rivet ?? 0;
    const both = count('rivet_bolt', 'chaff_canister');
    expect(Math.abs((both.rivet ?? 0) - alone)).toBeLessThanOrEqual(2);
    expect(both.chaff ?? 0).toBeGreaterThan(5);
  });
});
