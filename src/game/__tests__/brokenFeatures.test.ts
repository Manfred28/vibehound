import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout } from '../chainReadout';
import { emitCastNode } from '../ordnance/emitCast';
import { updateLivingWeapons } from '../ordnance/livingWeapons';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { canFitRetrofitAt, fitRetrofit, pickDefaultRetrofitSlot } from '../upgrades/airframeRetrofits';
import { createInitialWorldState } from '../world/createWorld';
import type { EnemyUnit, EngineWorldState } from '../engineState';

function makeBarrel(ids: string[], extra: Partial<BarrelState> = {}): BarrelState {
  return {
    slotCount: ids.length,
    slots: ids.map((id) => createModuleItem(id.replace('+', '') as ModuleArchetypeId, id.endsWith('+'))),
    reserve: [],
    reserveCapacity: 2,
    enchantments: {},
    retrofits: [],
    ...extra,
  };
}

function addCat(world: EngineWorldState, x: number, y: number): EnemyUnit {
  const cat = {
    id: 1, x, y, kind: 'tabby_scout', level: 1, vx: 0, vy: 0, angle: 0, radius: 22, hp: 5000, maxHp: 5000,
    armor: 0, maxArmor: 0, armorBrokenTimer: 0, fireCooldown: 1, stateTimer: 0, telegraphTimer: 0,
    telegraphAngle: 0, hitFlash: 0, igniteDps: 0, igniteTimer: 0, igniteTickAccum: 0, napalmTickAccum: 0,
    scorchedTimer: 0, scorchedBonus: 0, sunderTimer: 0, sunderBonus: 0, phase: 1, spiralAngle: 0, orbitDir: 1,
    targetX: x, targetY: y, scoreValue: 1, dropChance: 0, isElite: false,
  } as EnemyUnit;
  world.enemies.push(cat);
  return cat;
}

/** The first bullet of a cast, with only what its elements set. */
function shoot(world: EngineWorldState, node: Parameters<typeof emitCastNode>[1]) {
  const before = new Set(world.playerBullets.filter((b) => b.active));
  emitCastNode(world, node, 600, 400, 0, 1, -1);
  const b = world.playerBullets.find((x) => x.active && !before.has(x))!;
  return { ignite: b.igniteDpsMult > 0, rime: b.rimeStacksOnHit, acid: b.corrosiveStacksOnHit, charge: b.chargeOnHit, arcs: b.chainJumps };
}

describe('elements reach the shots', () => {
  it('Prismatic Chamber puts all four elements on every hit, for 25% less damage', () => {
    const plain = makeBarrel(['heavy_brass', 'rivet_bolt']);
    const plainNode = compileBarrelPlan(plain, []).blocks[0].rootNodes[0];
    const node = compileBarrelPlan(fitRetrofit(plain, 'prismatic_chamber', 1), []).blocks[0].rootNodes[0];
    const world = createInitialWorldState();
    const all = { ignite: true, rime: 1, acid: 1, charge: 1, arcs: 0 };
    expect([0, 1].map(() => shoot(world, node))).toEqual([all, all]);
    expect(node.damage).toBeCloseTo(plainNode.damage * 0.75);
  });

  it('Prismatic Chamber keeps the extra stacks of a gun that has its own element', () => {
    const barrel = fitRetrofit(makeBarrel(['hoarfrost_needle']), 'prismatic_chamber', 0);
    const node = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];
    expect(shoot(createInitialWorldState(), node)).toMatchObject({ ignite: true, rime: 2, acid: 1, charge: 1 });
  });

  it.each([
    ['hoarfrost_needle', { rime: 2 }],
    ['incendiary_flare', { ignite: true }],
    ['blight_wasp', { acid: 1 }],
    ['arc_spark', { charge: 1 }],
  ])('Crossfeed hands the element of %s to the next gun', (gun, element) => {
    const plan = compileBarrelPlan(makeBarrel([gun, 'on_hit_trigger', 'crossfeed', 'flak_canister']), []);
    const payload = plan.blocks[0].rootNodes[0].triggers[0].payload;
    expect(shoot(createInitialWorldState(), payload)).toMatchObject(element);
  });

  it('only Crossfeed+ works both ways', () => {
    const first = (card: string) =>
      shoot(
        createInitialWorldState(),
        compileBarrelPlan(makeBarrel(['rivet_bolt', 'on_hit_trigger', card, 'hoarfrost_needle']), []).blocks[0].rootNodes[0]
      ).rime;
    expect(first('crossfeed')).toBe(0);
    expect(first('crossfeed+')).toBeGreaterThan(0);
  });
});

describe('rare guns', () => {
  const nodeOf = (ids: string[], retrofits: BarrelState['retrofits'] = []) =>
    compileBarrelPlan(makeBarrel(ids, { retrofits }), []).blocks[0].rootNodes[0];

  it.each(['cryo_spire', 'big_mine'])('a linked %s is planted where the shot landed', (gun) => {
    const world = createInitialWorldState();
    const payload = nodeOf(['rivet_bolt', 'on_hit_trigger', gun]).triggers[0].payload;
    emitCastNode(world, payload, 500, 300, 0.7, 1, -1);
    expect(world.livingWeapons.cryoSpire ?? world.livingWeapons.bigMine).toMatchObject({ x: 500, y: 300 });
  });

  it('the Queen carries elements, armor shred and crits', () => {
    const world = createInitialWorldState();
    const cat = addCat(world, 500, 300);
    const node = nodeOf(['cryo_choke', 'voltaic_choke', 'armor_shredder', 'queen_wasp']);
    emitCastNode(world, node, 480, 300, 0, 1, -1);
    updateLivingWeapons(world, 0.02);
    expect(cat.hp).toBeLessThan(5000);
    expect(cat.rimeStacks).toBeGreaterThan(0);
    expect(cat.sunderTimer).toBeGreaterThan(0);

    const damage = (crit: number) => {
      const w = createInitialWorldState();
      const target = addCat(w, 500, 300);
      emitCastNode(w, { ...nodeOf(['queen_wasp']), critChance: crit }, 480, 300, 0, 1, -1);
      const random = Math.random;
      Math.random = () => 0.5;
      updateLivingWeapons(w, 0.02);
      Math.random = random;
      return 5000 - target.hp;
    };
    expect(damage(0.9)).toBeGreaterThan(damage(0));
  });

  it('The Big One follows the aim, trips on the edge of a big cat and goes off once', () => {
    const world = createInitialWorldState();
    Object.assign(world.player, { aimTargetX: 400, aimTargetY: 300 });
    const node = nodeOf(['big_mine']);
    emitCastNode(world, node, 200, 300, 0, 1, -1);
    const mine = world.livingWeapons.bigMine!;
    expect(mine.x).toBe(400);
    Object.assign(world.player, { aimTargetX: 200, aimTargetY: 600 });
    emitCastNode(world, node, 200, 300, Math.PI / 2, 1, -1);
    expect([mine.targetX, mine.targetY].map(Math.round)).toEqual([200, 600]);
    for (let i = 0; i < 40; i += 1) updateLivingWeapons(world, 0.05);
    expect([mine.x, mine.y].map(Math.round)).toEqual([200, 600]);

    const boss = addCat(world, 200, 600);
    boss.radius = 60;
    boss.x += 100;
    updateLivingWeapons(world, 0.02);
    expect(mine.armed).toBe(true);
    updateLivingWeapons(world, 0.5);
    expect(boss.hp).toBeLessThan(5000);
    expect(world.livingWeapons.bigMine).toBeNull();
  });

  it('Tail Gun and Wing Guns never feed them', () => {
    const world = createInitialWorldState();
    emitCastNode(world, nodeOf(['queen_wasp']), 200, 300, 0, 1, -1, undefined, { suppressTriggers: true });
    expect(world.livingWeapons.queenWasp).toBeNull();
    const barrel = makeBarrel(['rivet_bolt'], { retrofits: ['wing_guns'], reserve: [createModuleItem('queen_wasp')] });
    expect(compileBarrelPlan(barrel, []).wingNodes).toHaveLength(0);
  });

  it('modules and triggers that do nothing for them say so', () => {
    const barrel = makeBarrel(['homing_vane', 'queen_wasp', 'on_expire_trigger', 'rivet_bolt']);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.unusedSlotIndices).toContain(0);
    expect(plan.unwiredTriggerIndices).toContain(2);
    expect(buildPlainLanguageChainReadout(plan, barrel).warnings.join(' ')).toMatch(/Does nothing after Queen Wasp/);
  });
});

describe('slot-based retrofits', () => {
  const barrel = makeBarrel(['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'counterweight', 'rail_slug']);

  it('fit only where they do something, and default to a gun', () => {
    const fitting = (id: Parameters<typeof canFitRetrofitAt>[0]) =>
      barrel.slots.flatMap((_, i) => (canFitRetrofitAt(id, barrel, i) ? [i] : []));
    expect(fitting('prismatic_chamber')).toEqual([1, 4]);
    expect(fitting('clockwork_wingman')).toEqual([1, 4]);
    expect(fitting('double_stamped')).toEqual([0, 1, 2, 4]);
    expect(pickDefaultRetrofitSlot('prismatic_chamber', barrel)).toBe(4);
  });

  it('warn when their chamber holds nothing they work on', () => {
    const misfit = fitRetrofit(barrel, 'prismatic_chamber', 0);
    const warnings = buildPlainLanguageChainReadout(compileBarrelPlan(misfit, []), misfit).warnings;
    expect(warnings).toContain('Prismatic Chamber (Slot 1) needs a gun in its chamber.');
  });
});

it('Slow Burn works on a linked gun', () => {
  const plan = compileBarrelPlan(
    makeBarrel(['rivet_bolt', 'on_crit_trigger', 'slow_burn', 'incendiary_flare', 'on_hit_trigger', 'rail_slug']),
    []
  );
  expect(plan.blocks[0].rootNodes[0].triggers[0].payload.slowBurn).toBe(true);
});
