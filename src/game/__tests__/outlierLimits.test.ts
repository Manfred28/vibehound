import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import type { EnemyUnit, EngineWorldState } from '../engineState';
import { MAX_ZAPS, tickBallLightning } from '../ordnance/ballLightning';
import { DISCHARGE_COOLDOWN_SEC, triggerChargeDischarge } from '../ordnance/chargeStatus';
import { emitCastNode, updateDelayedMythicCasts } from '../ordnance/emitCast';
import { updateLivingWeapons } from '../ordnance/livingWeapons';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { getVolleyPower } from '../ordnance/volleyFalloff';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { createInitialWorldState } from '../world/createWorld';
import { createDefaultPlayerBullet } from '../world/playerBulletDefaults';

const makeBarrel = (ids: string[], retrofits: BarrelState['retrofits'] = []): BarrelState => ({
  slotCount: ids.length,
  slots: ids.map((id) => createModuleItem(id.replace('+', '') as ModuleArchetypeId, id.endsWith('+'))),
  reserve: [],
  reserveCapacity: 2,
  enchantments: {},
  retrofits,
});

function addCat(world: EngineWorldState): EnemyUnit {
  const cat = {
    id: 1, x: 500, y: 300, kind: 'tabby_scout', level: 1, vx: 0, vy: 0, angle: 0, radius: 22, hp: 1e6, maxHp: 1e6,
    armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 1, stateTimer: 0, telegraphTimer: 0,
    telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0, napalmTickAccum: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1, spiralAngle: 0, orbitDir: 1,
    targetX: 500, targetY: 300, scoreValue: 1, dropChance: 0, isElite: false,
  } as EnemyUnit;
  world.enemies.push(cat);
  return cat;
}

describe('limits on what multiplies', () => {
  it('hits of one volley on one foe weaken after 12 and again after 24', () => {
    const world = createInitialWorldState();
    const powers = Array.from({ length: 25 }, () => getVolleyPower(world, 7, 1));
    expect([powers[11], powers[12], powers[23], powers[24]]).toEqual([1, 0.5, 0.5, 0.25]);
    expect(getVolleyPower(world, 7, 2)).toBe(1);
  });

  it('a delayed cast keeps the volley it belongs to', () => {
    const world = createInitialWorldState();
    const node = compileBarrelPlan(makeBarrel(['rivet_bolt']), []).blocks[0].rootNodes[0];
    world.delayedMythicCasts.push({
      delay: 0, node, spreadScale: 1, damageScale: 1, suppressTriggers: false, isGhost: false,
      singleShotOnly: false, originOffsetX: 0, originOffsetY: 0, fixedOrigin: false, rootShotId: 42,
    });
    updateDelayedMythicCasts(world, 0.1, () => {});
    expect(world.playerBullets.find((b) => b.active)?.rootShotId).toBe(42);
  });

  it('any number of orbs can only zap one foe so often', () => {
    const world = createInitialWorldState();
    const cat = addCat(world);
    const orbs = Array.from({ length: 60 }, () =>
      Object.assign(createDefaultPlayerBullet(), {
        x: 500, y: 300, damage: 100, ballZapInterval: 0.25, ballZapTimer: 0.25, ballZapRange: 120, ballZapTargets: 2, ballZapDamageMult: 1,
      })
    );
    let zaps = 0;
    for (const orb of orbs) {
      const before = cat.hp;
      tickBallLightning(world, orb, 0.01, () => {});
      if (cat.hp < before) zaps += 1;
    }
    expect(zaps).toBe(MAX_ZAPS);
  });

  it('a foe discharges at most once per cooldown and keeps its Charge meanwhile', () => {
    const world = createInitialWorldState();
    const cat = addCat(world);
    const discharge = () => {
      const before = cat.hp;
      Object.assign(cat, { chargeStacks: 3, chargeTimer: 4 });
      triggerChargeDischarge(world, cat, 100, 'arc', 0, false);
      return before - cat.hp;
    };
    expect(discharge()).toBeGreaterThan(0);
    expect(discharge()).toBe(0);
    expect(cat.chargeStacks).toBe(3);
    world.totalTime += DISCHARGE_COOLDOWN_SEC;
    expect(discharge()).toBeGreaterThan(0);
  });

  it('a fat feed of a rare gun does not start a fat burn', () => {
    const burn = (casts: number) => {
      const world = createInitialWorldState();
      const cat = addCat(world);
      const node = compileBarrelPlan(makeBarrel(['vitriol_ampoule']), []).blocks[0].rootNodes[0];
      const queen = compileBarrelPlan(makeBarrel(['queen_wasp']), []).blocks[0].rootNodes[0];
      const acidQueen = { ...queen, critChance: 0, corrosiveStacksOnHit: 1, corrosiveDpsMult: node.corrosiveDpsMult };
      for (let i = 0; i < casts; i += 1) emitCastNode(world, acidQueen, 480, 300, 0, 1, -1);
      updateLivingWeapons(world, 0.13);
      return cat.corrodedDps;
    };
    expect(burn(10)).toBe(burn(1));
  });

  it('Counterweight is idle next to an Alternator, which waits for the slower gun anyway', () => {
    const plan = compileBarrelPlan(makeBarrel(['rivet_bolt', 'counterweight', 'alternator', 'rail_slug']), []);
    expect(plan.unusedSlotIndices).toEqual([1]);
  });

  it('Full Salvo waits for the slowest gun, also with an Alternator', () => {
    const ids = ['rivet_bolt', 'alternator', 'rail_slug'];
    const rail = compileBarrelPlan(makeBarrel(ids), []).blocks[1].rootNodes[0];
    const salvo = compileBarrelPlan(makeBarrel(ids, ['full_salvo']), []);
    expect(salvo.blocks[0].fireIntervalSec).toBeCloseTo(rail.fireIntervalSec * 1.25, 4);
  });

  it('Copy Press copies the plain module, and only its + copies a +', () => {
    const damage = (press: string) =>
      compileBarrelPlan(makeBarrel(['heavy_brass+', press, 'rivet_bolt']), []).blocks[0].rootNodes[0].damage;
    expect(damage('copy_press+')).toBeGreaterThan(damage('copy_press'));
  });
});
