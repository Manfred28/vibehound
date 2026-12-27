import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import type { BarrelState, ModuleArchetypeId, RetrofitId } from '../types';
import { ALL_RETROFIT_IDS, rollAirframeRetrofitChoices } from '../upgrades/airframeRetrofits';

installHeadlessBrowserGlobals();

function barrelOf(
  slots: ModuleArchetypeId[],
  retrofits: RetrofitId[] = [],
  reserve: ModuleArchetypeId[] = []
): BarrelState {
  return {
    ...createStarterBarrel('terrier'),
    slotCount: slots.length,
    slots: slots.map((id) => createModuleItem(id)),
    reserve: reserve.map((id) => createModuleItem(id)),
    retrofits,
  };
}
const roots = (b: BarrelState) => compileBarrelPlan(b).blocks.flatMap((block) => block.rootNodes);

/** Fires for a few seconds and counts the shots that leave towards and away from the aim. */
function fly(barrel: BarrelState) {
  const actMap = getActMap(generateRunMap(3, { 1: ['boss_zeppelin'] }, 0), 1);
  const node = actMap.nodes.find((n) => n.type === 'skirmish')!;
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(barrel),
    defenseProfile: defense,
    relicIds: [],
  });
  const w = engine.world;
  const seen = { back: 0, types: new Set<string>() };
  const active = new Set<unknown>();
  for (let t = 0; t < 8; t += 1 / 60) {
    w.player.invulnTimer = 1;
    engine.step(1 / 60);
    for (const b of w.playerBullets) {
      if (!b.active) active.delete(b);
      else if (!active.has(b)) {
        active.add(b);
        seen.types.add(b.projectileType);
        if (b.vx * Math.cos(w.player.aimAngle) + b.vy * Math.sin(w.player.aimAngle) < 0) seen.back += 1;
      }
    }
  }
  return seen;
}

describe('Boss retrofits', () => {
  it('always leaves a real choice of three, at the second boss too', () => {
    expect(ALL_RETROFIT_IDS).toHaveLength(20);
    const second = rollAirframeRetrofitChoices(['tail_gun']);
    expect(new Set(second.map((r) => r.id)).size).toBe(3);
    expect(second.some((r) => r.id === 'tail_gun')).toBe(false);
  });

  it('Master Chamber gives the Slot 1 modifier to every projectile, once each', () => {
    const slots: ModuleArchetypeId[] = ['heavy_brass', 'rivet_bolt', 'flak_canister'];
    const [rivet, flak] = roots(barrelOf(slots));
    const [masterRivet, masterFlak] = roots(barrelOf(slots, ['master_chamber']));
    expect(masterRivet.damage).toBeCloseTo(rivet.damage);
    expect(masterFlak.damage).toBeGreaterThan(flak.damage);
    expect(compileBarrelPlan(barrelOf(slots, ['master_chamber'])).unusedSlotIndices).toEqual([]);
  });

  it('Master Chamber leaves multicasts and modifiers in other slots alone', () => {
    for (const slots of [
      ['twin_barrel', 'rivet_bolt', 'flak_canister'],
      ['rivet_bolt', 'heavy_brass', 'flak_canister', 'rivet_bolt'],
    ] as ModuleArchetypeId[][]) {
      expect(roots(barrelOf(slots, ['master_chamber']))).toEqual(roots(barrelOf(slots)));
    }
    expect(compileBarrelPlan(barrelOf(['heavy_brass'], ['master_chamber'])).unusedSlotIndices).toEqual([0]);
  });

  it('Long Breech trades fire rate for damage, for payloads too', () => {
    const slots: ModuleArchetypeId[] = ['rivet_bolt', 'on_hit_trigger', 'flak_canister'];
    const [plain] = roots(barrelOf(slots));
    const [long] = roots(barrelOf(slots, ['long_breech']));
    expect(long.damage / plain.damage).toBeCloseTo(1.4);
    expect(long.triggers[0].payload.damage / plain.triggers[0].payload.damage).toBeCloseTo(1.4);
    expect(long.fireIntervalSec / plain.fireIntervalSec).toBeCloseTo(1.25);
  });

  it('Wing Guns fires reserve projectiles and skips other spares', () => {
    const reserve: ModuleArchetypeId[] = ['flak_canister', 'heavy_brass'];
    const barrel = barrelOf(['rivet_bolt'], ['wing_guns'], reserve);
    expect(compileBarrelPlan(barrel).wingNodes.map((n) => n.archetypeId)).toEqual(['flak_canister']);
    expect(fly(barrel).types.size).toBe(2);
    expect(fly(barrelOf(['rivet_bolt'], [], reserve)).types.size).toBe(1);
  });

  it('Tail Gun fires behind the plane', () => {
    expect(fly(barrelOf(['rivet_bolt'])).back).toBe(0);
    expect(fly(barrelOf(['rivet_bolt'], ['tail_gun'])).back).toBeGreaterThan(5);
  });
});
