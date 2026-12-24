import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createDefaultMetaSave, recordRunCompletionInMeta } from '../meta/metaProgression';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { RELIC_CATALOG } from '../relics/relicCatalog';
import {
  getRelicBazaarDiscountPct,
  getRelicEncounterClearHullHeal,
  getRelicSkipDraftScripBonus,
} from '../relics/relicHooks';
import { AIRFRAME_RETROFITS } from '../upgrades/airframeRetrofits';
import { SLOT_ENCHANTMENTS } from '../upgrades/fieldTuneUps';

import { createInitialWorldState } from '../engineState';
import { applyRimeAndShatter } from '../ordnance/cryoStatus';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import { getRelicHangarRepairFraction } from '../relics/relicHooks';

describe('Three-Tier Upgrades, 34 Relics & Horizontal Meta Progression', () => {
  it('ships all 34 relics with clean helper hook effects', () => {
    expect(Object.keys(RELIC_CATALOG)).toHaveLength(34);
    expect(getRelicEncounterClearHullHeal(['lucky_aviator_scarf'])).toBe(10);
    expect(getRelicSkipDraftScripBonus(['scavengers_habit'])).toBe(40);
    expect(getRelicSkipDraftScripBonus([])).toBe(25);
    expect(getRelicBazaarDiscountPct(['barons_signet'])).toBe(20);
    expect(getRelicHangarRepairFraction([])).toBe(0.4);
    expect(getRelicHangarRepairFraction(['field_canteen'])).toBe(0.55);
  });

  it('wires acid_reservoir (+15% damage vs Corroded) and cryo_prism (+4 shatter shards)', () => {
    const baseWorld = createInitialWorldState();
    const relicWorld = createInitialWorldState();
    relicWorld.ownedRelicIds.add('acid_reservoir');
    relicWorld.ownedRelicIds.add('cryo_prism');

    const makeDummy = () => ({
      id: 901,
      kind: 'tabby_fighter' as const,
      x: 500,
      y: 300,
      vx: 0,
      vy: 0,
      hp: 500,
      maxHp: 500,
      armor: 0,
      maxArmor: 0,
      radius: 24,
      facing: 0,
      fireCooldown: 1,
      telegraphTimer: 0,
      hitFlash: 0,
      armorBrokenTimer: 0,
      sunderTimer: 0,
      igniteTimer: 0,
      igniteDps: 0,
      corrodedStacks: 3,
      corrodedTimer: 4,
      frozenTimer: 1.0,
      rimeStacks: 5,
      rimeStoredPower: 120,
      rimeTimer: 4,
      freezeDrLevel: 0,
      freezeDrTimer: 0,
      phase: 1,
      aiTimer: 0,
      pendingRemoval: false,
    });

    const eBase = makeDummy();
    const eRelic = makeDummy();
    dealEnemyDamage(baseWorld, eBase as any, 100, 'rivet_bolt', 0, 'direct', true, 1);
    dealEnemyDamage(relicWorld, eRelic as any, 100, 'rivet_bolt', 0, 'direct', true, 1);
    const dmgBase = 500 - eBase.hp;
    const dmgRelic = 500 - eRelic.hp;
    // acid_reservoir adds +15% on top of corroded vulnerability
    expect(dmgRelic).toBeGreaterThan(Math.round(dmgBase * 1.12));

    const fBase = makeDummy();
    const fRelic = makeDummy();
    applyRimeAndShatter(
      baseWorld,
      fBase as any,
      80,
      true,
      0,
      0,
      0,
      false,
      1,
      'hoarfrost_needle',
      0,
      [],
      0
    );
    applyRimeAndShatter(
      relicWorld,
      fRelic as any,
      80,
      true,
      0,
      0,
      0,
      false,
      1,
      'hoarfrost_needle',
      0,
      [],
      0
    );
    const baseSplinters = baseWorld.playerBullets.filter((b) => b.active).length;
    const relicSplinters = relicWorld.playerBullets.filter((b) => b.active).length;
    expect(relicSplinters - baseSplinters).toBe(4);
  });

  it('applies Slot Enchantments and Airframe Retrofits inside compileBarrelPlan', () => {
    const barrel = createStarterBarrel('terrier');
    barrel.slots = [
      createModuleItem('rivet_bolt', false),
      createModuleItem('heavy_brass', false),
      null,
      null,
    ];

    const basePlan = compileBarrelPlan(barrel, [], 1.0);
    const baseDmg = basePlan.blocks[0].rootNodes[0].damage;

    // Looping Feed wraps trailing heavy_brass onto Slot 1!
    const wrappedBarrel = {
      ...barrel,
      retrofits: [AIRFRAME_RETROFITS.looping_feed.id],
      enchantments: {
        0: SLOT_ENCHANTMENTS.overbored_rifling,
      },
    };
    const wrappedPlan = compileBarrelPlan(wrappedBarrel, [], 1.0);
    expect(wrappedPlan.blocks[0].rootNodes[0].damage).toBeGreaterThan(baseDmg * 1.4);
  });

  it('tracks strictly horizontal meta unlocks (Pack 1, Moth, Solar Crown Ascension 0-5)', () => {
    const initial = createDefaultMetaSave();
    expect(initial.pack1Unlocked).toBe(false);
    expect(initial.mothUnlocked).toBe(false);
    expect(initial.maxUnlockedAscension).toBe(0);

    const afterFirstWin = recordRunCompletionInMeta(initial, {
      won: true,
      ascension: 0,
      bossesDefeatedInRun: 3,
      score: 4200,
    });
    expect(afterFirstWin.nextMeta.pack1Unlocked).toBe(true);
    expect(afterFirstWin.nextMeta.mothUnlocked).toBe(true);
    expect(afterFirstWin.nextMeta.maxUnlockedAscension).toBe(1);
    expect(afterFirstWin.newlyUnlocked.length).toBeGreaterThanOrEqual(3);
  });
});
