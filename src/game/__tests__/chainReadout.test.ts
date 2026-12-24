import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { compileBarrelPlan } from '../chainCompiler';
import { buildPlainLanguageChainReadout } from '../chainReadout';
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
});
