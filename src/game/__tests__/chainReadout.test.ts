import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { compileBarrelPlan } from '../chainCompiler';
import {
  buildPlainLanguageChainReadout,
  findTriggerLink,
  getBarrelChains,
  previewRetrofitOnBarrel,
} from '../chainReadout';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { buildFirstLinkChatter } from '../pilotRadio';
import type { ModuleArchetypeId, RetrofitId } from '../types';

describe('plain-language chain readout', () => {
  it('describes a chained trigger barrel in plain English with zero warnings', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [
        createModuleItem('twin_barrel', false),
        createModuleItem('rivet_bolt', false),
        createModuleItem('on_hit_trigger', false),
        createModuleItem('brass_nova', true),
      ],
    };
    const plan = compileBarrelPlan(barrel);
    const readout = buildPlainLanguageChainReadout(plan, barrel);

    expect(readout.warnings).toHaveLength(0);
    expect(readout.steps).toHaveLength(1);
    expect(readout.steps[0].summary).toContain('Rivet');
    expect(readout.steps[0].summary).toContain('on hit');
    expect(readout.steps[0].summary).toContain('Brass Nova+');
    expect(readout.headline.length).toBeGreaterThan(5);
  });

  it('warns clearly on unwired triggers and trailing modifiers', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [
        createModuleItem('on_hit_trigger', false),
        createModuleItem('rivet_bolt', false),
        createModuleItem('heavy_brass', false),
        null,
      ],
    };
    const plan = compileBarrelPlan(barrel);
    const readout = buildPlainLanguageChainReadout(plan, barrel);

    expect(readout.warnings.some((w) => w.includes('Slot 1'))).toBe(true);
    expect(readout.warnings.some((w) => w.includes('Slot 3'))).toBe(true);
  });

  it('reports an explicit no-active-weapon headline when barrel has no projectiles', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [createModuleItem('heavy_brass', false), null, null, null],
    };
    const plan = compileBarrelPlan(barrel);
    const readout = buildPlainLanguageChainReadout(plan, barrel);

    expect(readout.steps).toHaveLength(0);
    expect(readout.headline.toLowerCase()).toContain('no active weapon');
  });

  it('describes every step of a cycling barrel in the headline', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slots: [
        createModuleItem('rivet_bolt', false),
        createModuleItem('prism_beam', false),
        null,
        null,
      ],
    };
    const { headline } = buildPlainLanguageChainReadout(compileBarrelPlan(barrel), barrel);
    expect(headline).toContain('Rivet Bolt');
    expect(headline).toContain('Prism Beam');
  });

  it('says which barrel fires what with Twin Breech Split', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 4,
      slots: [createModuleItem('rivet_bolt', false), null, createModuleItem('prism_beam', false), null],
      retrofits: ['twin_breech_split' as const],
    };
    const { headline } = buildPlainLanguageChainReadout(compileBarrelPlan(barrel), barrel);
    expect(headline).toMatch(/A fires .*Rivet Bolt.*, B fires .*Prism Beam/);
  });

  it('previews the trigger link that Twin Breech Split would cut', () => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: 6,
      slots: [
        createModuleItem('twin_barrel', false),
        createModuleItem('rivet_bolt', false),
        createModuleItem('on_crit_trigger', false),
        createModuleItem('prism_beam', true),
        null,
        null,
      ],
    };
    const split = previewRetrofitOnBarrel(barrel, 'twin_breech_split');
    expect(split.changesChain).toBe(true);
    expect(split.newWarnings.some((w) => w.includes('On-Crit Relay'))).toBe(true);

    const echo = previewRetrofitOnBarrel(barrel, 'echo_breech');
    expect(echo.changesChain).toBe(false);
    expect(echo.newWarnings).toEqual([]);
  });
});

describe('barrel chains', () => {
  const read = (modules: (ModuleArchetypeId | null)[], retrofits: RetrofitId[] = []) => {
    const barrel = {
      ...createStarterBarrel('terrier'),
      slotCount: modules.length,
      slots: modules.map((id) => (id ? createModuleItem(id, false) : null)),
      retrofits,
    };
    const plan = compileBarrelPlan(barrel);
    return {
      spans: getBarrelChains(plan).map((c) => [c.start, c.end]),
      hint: buildPlainLanguageChainReadout(plan, barrel).hint,
      link: findTriggerLink(plan, barrel),
    };
  };

  it('breaks between guns that take turns, and says how to link them', () => {
    const { spans, hint, link } = read(['twin_barrel', 'rivet_bolt', 'flak_canister', null]);
    expect(spans).toEqual([[0, 1], [2, 2]]);
    expect(hint).toBe(
      'Rivet Bolt and Flak Canister take turns. Put a trigger between them to fire both.'
    );
    expect(link).toBeNull();
  });

  it('runs through a trigger link, also across an empty chamber', () => {
    const { spans, hint, link } = read(['rivet_bolt', null, 'on_hit_trigger', 'flak_canister']);
    expect(spans).toEqual([[0, 3]]);
    expect(hint).toBeNull();
    expect(buildFirstLinkChatter(link!, 'swift').lines).toEqual([
      { speaker: 'pippa_spark', text: 'Guns are linked! Now every Rivet Bolt hit fires Flak Canister too.' },
    ]);
  });

  it('names the end of one chain and the start of the next', () => {
    const { spans, hint } = read(['rivet_bolt', 'on_hit_trigger', 'flak_canister', 'rail_slug']);
    expect(spans).toEqual([[0, 2], [3, 3]]);
    expect(hint).toContain('Flak Canister and Rail Slug take turns');
  });

  it('is not fooled by retrofits that share, wrap, weld or split the barrel', () => {
    expect(read(['rivet_bolt', 'flak_canister', 'heavy_brass'], ['looping_feed']).spans).toEqual([
      [0, 0],
      [1, 1],
    ]);
    expect(read(['heavy_brass', 'rivet_bolt', 'flak_canister'], ['master_chamber']).spans).toEqual([
      [0, 1],
      [2, 2],
    ]);
    const welded = read(['twin_barrel', 'rivet_bolt', 'flak_canister'], ['welded_free_relay']);
    expect(welded.spans).toEqual([[0, 2]]);
    expect(welded.link).toBeNull();
    const split = read(['twin_barrel', 'rivet_bolt', 'flak_canister', null], ['twin_breech_split']);
    expect(split.spans).toEqual([[0, 1], [2, 2]]);
    expect(split.hint).toBeNull();
  });
});
