import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { compileBarrelPlan, MAX_CHAIN_DEPTH } from '../chainCompiler';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';

function makeBarrel(slots: (ReturnType<typeof createModuleItem> | null)[], extra?: Partial<BarrelState>): BarrelState {
  const base = createStarterBarrel('terrier');
  return {
    ...base,
    slotCount: Math.max(4, slots.length),
    slots,
    enchantments: {},
    retrofits: [],
    ...extra,
  };
}

describe('roguelike forward chain compiler (ORD-R1..R12)', () => {
  it('compiles modifiers left-to-right onto the next projectile and flags trailing modifiers', () => {
    const barrel = makeBarrel([
      createModuleItem('heavy_brass', false),
      createModuleItem('twin_barrel', false),
      createModuleItem('rivet_bolt', false),
      createModuleItem('rapid_breech', false),
    ]);
    const plan = compileBarrelPlan(barrel);
    expect(plan.blocks).toHaveLength(1);
    const root = plan.blocks[0].rootNodes[0];
    expect(root.archetypeId).toBe('rivet_bolt');
    expect(root.count).toBeGreaterThanOrEqual(2);
    expect(root.damage).toBeGreaterThan(10);
    expect(plan.unusedSlotIndices).toEqual([3]);
    expect(plan.unwiredTriggerIndices).toEqual([]);
  });

  it('adds up the damage bonuses of different modifiers and multiplies multicast penalties', () => {
    const damageWith = (...ids: Parameters<typeof createModuleItem>[0][]) =>
      compileBarrelPlan(makeBarrel([...ids, 'rail_slug' as const].map((id) => createModuleItem(id, true))))
        .blocks[0].rootNodes[0].damage;
    const plain = damageWith();
    expect(damageWith('heavy_brass') / plain).toBeCloseTo(1.6);
    expect(damageWith('heavy_brass', 'armor_shredder') / plain).toBeCloseTo(1.92);
    expect(damageWith('heavy_brass', 'armor_shredder', 'twin_barrel') / plain).toBeCloseTo(1.92 * 0.82);
  });

  it('wires triggers forward onto the preceding projectile and respects MAX_CHAIN_DEPTH', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt', false),
      createModuleItem('on_hit_trigger', false),
      createModuleItem('arc_spark', false),
      createModuleItem('on_crit_trigger', false),
      createModuleItem('brass_nova', false),
      createModuleItem('on_kill_trigger', false),
      createModuleItem('prism_beam', false),
      createModuleItem('on_expire_trigger', false),
    ]);
    const plan = compileBarrelPlan(barrel);
    expect(plan.blocks).toHaveLength(1);
    const root = plan.blocks[0].rootNodes[0];
    expect(root.triggers).toHaveLength(1);
    expect(root.triggers[0].type).toBe('on_hit');
    expect(root.triggers[0].payload.archetypeId).toBe('arc_spark');
    expect(root.triggers[0].payload.triggers[0].type).toBe('on_crit');
    expect(root.triggers[0].payload.triggers[0].payload.archetypeId).toBe('brass_nova');
    expect(MAX_CHAIN_DEPTH).toBe(3);
    // Trailing trigger without a following projectile is flagged unwired
    expect(plan.unwiredTriggerIndices).toContain(7);
  });

  it('supports Looping Feed retrofit wrapping the last modifier onto slot 0', () => {
    const plainBarrel = makeBarrel([
      createModuleItem('rivet_bolt', false),
      null,
      null,
      createModuleItem('heavy_brass', false),
    ]);
    const loopedBarrel = makeBarrel(
      [
        createModuleItem('rivet_bolt', false),
        null,
        null,
        createModuleItem('heavy_brass', false),
      ],
      { retrofits: ['looping_feed'] }
    );
    const plain = compileBarrelPlan(plainBarrel, []);
    const looped = compileBarrelPlan(loopedBarrel, []);
    expect(looped.blocks[0].rootNodes[0].damage).toBeGreaterThan(
      plain.blocks[0].rootNodes[0].damage
    );
  });

  it('supports Twin Breech Split retrofit firing left and right halves simultaneously', () => {
    const barrel = makeBarrel(
      [
        createModuleItem('rivet_bolt', false),
        createModuleItem('heavy_brass', false),
        createModuleItem('flak_canister', false),
        createModuleItem('rapid_breech', false),
      ],
      { retrofits: ['twin_breech_split'] }
    );
    const plan = compileBarrelPlan(barrel);
    expect(plan.hasTwinBreechSplit).toBe(true);
    expect(plan.blocks).toHaveLength(1);
    expect(plan.blocks[0].rootNodes).toHaveLength(2);
    expect(plan.blocks[0].rootNodes[0].archetypeId).toBe('rivet_bolt');
    expect(plan.blocks[0].rootNodes[1].archetypeId).toBe('flak_canister');
  });

  it('supports Palindrome Feed relic precompiling reversed blocks', () => {
    const barrel = makeBarrel([
      createModuleItem('heavy_brass', false),
      createModuleItem('rivet_bolt', false),
      createModuleItem('arc_spark', false),
      null,
    ]);
    const plan = compileBarrelPlan(barrel, ['palindrome_feed']);
    expect(plan.reversedBlocks.length).toBeGreaterThan(0);
    expect(plan.reversedBlocks[0].rootNodes[0].archetypeId).toBe('arc_spark');
  });

  it('handles Welded Free Relay retrofit linking Slots 2 & 3 with an automatic On-Hit relay', () => {
    const barrel = makeBarrel(
      [
        null,
        createModuleItem('rivet_bolt', false),
        createModuleItem('brass_nova', false),
        null,
      ],
      { retrofits: ['welded_free_relay'] }
    );
    const plan = compileBarrelPlan(barrel);
    expect(plan.blocks).toHaveLength(1);
    const root = plan.blocks[0].rootNodes[0];
    expect(root.archetypeId).toBe('rivet_bolt');
    expect(root.triggers.length).toBeGreaterThanOrEqual(1);
    expect(root.triggers[0].payload.archetypeId).toBe('brass_nova');
  });

  it('gives + upgraded modules meaningful mechanical punch over base modules', () => {
    const baseBarrel = makeBarrel([
      createModuleItem('twin_barrel', false),
      createModuleItem('rivet_bolt', false),
      null,
      null,
    ]);
    const upBarrel = makeBarrel([
      createModuleItem('twin_barrel', true),
      createModuleItem('rivet_bolt', true),
      null,
      null,
    ]);
    const basePlan = compileBarrelPlan(baseBarrel);
    const upPlan = compileBarrelPlan(upBarrel);
    expect(upPlan.blocks[0].rootNodes[0].count).toBeGreaterThan(
      basePlan.blocks[0].rootNodes[0].count
    );
    expect(upPlan.estimatedDps).toBeGreaterThan(basePlan.estimatedDps);
  });

  it('keeps stacked multicasts from compounding out of control (ADR-009)', () => {
    const multicasts = ['twin_barrel', 'tri_fan', 'ring_volley', 'burst_clock'] as const;
    const volley = (ids: readonly (typeof multicasts)[number][], upgraded: boolean) => {
      const mods = ids.map((id) => createModuleItem(id, upgraded));
      const plan = compileBarrelPlan(makeBarrel([...mods, createModuleItem('rivet_bolt', false)]));
      const root = plan.blocks[0].rootNodes[0];
      return root.damage * root.count * root.burstRepeats;
    };
    const bare = volley([], false);
    for (const id of multicasts) {
      expect(volley([id], false), id).toBeGreaterThan(bare * 1.5);
      expect(volley([id], true), id).toBeGreaterThan(volley([id], false));
    }
    expect(volley(multicasts, true)).toBeLessThan(bare * 12);
  });
});
