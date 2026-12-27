import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem, upgradeModuleItem } from '../ordnance/moduleCatalog';
import { describeRunStep } from '../persistence/choiceLog';
import { getRelicSkipDraftScripBonus } from '../relics/relicHooks';
import { getClearScrip, getModuleSalePrice, sellModule } from '../runMap/scripPay';
import { NO_HANGAR_VISIT } from '../runMap/hangar';
import { generateRunMap } from '../runMap/mapGenerator';
import type { RunState } from '../types';

const makeRun = (): RunState => ({
  runId: 'run_1',
  seed: 1,
  planeId: 'terrier',
  ascension: 0,
  act: 1,
  map: generateRunMap(1),
  currentNodeId: null,
  hull: 80,
  brassScrip: 30,
  barrel: { ...createStarterBarrel('terrier'), reserve: [createModuleItem('flak_canister')] },
  relicIds: [],
  airframeTweaks: [],
  elitesSlain: 0,
  bossesSlain: 0,
  nodesCleared: 0,
  score: 0,
  totalKills: 0,
  pendingReward: null,
  activeBazaar: null,
  activeHangarNodeId: null,
  ...NO_HANGAR_VISIT,
  status: 'active',
  modulePool: [],
  relicPool: [],
  bonusHull: 0,
  rerollsLeft: 0,
  bossesBeaten: [],
});

describe('Scrip pay', () => {
  it('scales a clear with its Skirmish Intel and Airspace Front', () => {
    const plain = getClearScrip('skirmish');
    expect(getClearScrip('skirmish', { skirmishIntel: 'supply_convoy' })).toBeGreaterThan(plain);
    expect(getClearScrip('skirmish', { airspaceFront: 'quiet_thermals' })).toBeLessThan(plain);
    expect(getClearScrip('elite')).toBeGreaterThan(getClearScrip('event'));
  });

  it('never pays more for a module than for selling its whole crate', () => {
    for (const id of ALL_MODULE_ARCHETYPE_IDS) {
      const base = createModuleItem(id);
      const plus = upgradeModuleItem(base);
      expect(getModuleSalePrice(base)).toBeGreaterThan(0);
      expect(getModuleSalePrice(plus)).toBeGreaterThan(getModuleSalePrice(base));
      expect(getModuleSalePrice(plus)).toBeLessThanOrEqual(getRelicSkipDraftScripBonus([]));
    }
  });
});

describe('Selling a module', () => {
  it('empties the pouch or chamber, pays once and is logged', () => {
    const run = makeRun();
    const price = getModuleSalePrice(run.barrel.reserve[0]);
    const sold = sellModule(run, 'reserve', 0);
    expect(sold.barrel.reserve).toHaveLength(0);
    expect(sold.brassScrip).toBe(30 + price);
    expect(sellModule(sold, 'reserve', 0)).toBe(sold);
    expect(describeRunStep(run, sold)).toMatchObject([
      { kind: 'sell', taken: ['flak_canister'], prices: [price] },
    ]);

    const slotSold = sellModule(run, 'slot', 0);
    expect(slotSold.barrel.slots[0]).toBeNull();
    expect(slotSold.barrel.slotCount).toBe(run.barrel.slotCount);
  });

  it('keeps the last module in the barrel', () => {
    const run = makeRun();
    const last = run.barrel.slots.findIndex(Boolean);
    const bare = {
      ...run,
      barrel: { ...run.barrel, slots: run.barrel.slots.map((m, i) => (i === last ? m : null)) },
    };
    expect(sellModule(bare, 'slot', last)).toBe(bare);
  });
});
