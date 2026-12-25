import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout, previewRetrofitOnBarrel } from '../chainReadout';
import { createModuleItem } from '../ordnance/moduleCatalog';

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
