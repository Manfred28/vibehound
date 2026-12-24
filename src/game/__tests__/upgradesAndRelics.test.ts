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

describe('Three-Tier Upgrades, 34 Relics & Horizontal Meta Progression', () => {
  it('ships all 34 relics with clean helper hook effects', () => {
    expect(Object.keys(RELIC_CATALOG)).toHaveLength(34);
    expect(getRelicEncounterClearHullHeal(['lucky_aviator_scarf'])).toBe(10);
    expect(getRelicSkipDraftScripBonus(['scavengers_habit'])).toBe(40);
    expect(getRelicSkipDraftScripBonus([])).toBe(25);
    expect(getRelicBazaarDiscountPct(['barons_signet'])).toBe(20);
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
