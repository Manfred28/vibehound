import { describe, expect, it } from 'vitest';
import {
  gunSweep,
  isWired,
  LAB_TIERS,
  mutateBuild,
  parseBuild,
  randomBuild,
  THEMED_BUILDS,
} from '../../../scripts/lib/labBuilds';
import { MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { createSeededRng } from '../runMap/mapGenerator';

const TIERS = Object.values(LAB_TIERS);
const base = (id: string) => id.replace('+', '');

describe('build lab barrels', () => {
  it('fills every slot of the reference and themed builds with modules that work', () => {
    for (const tier of TIERS) {
      for (const build of [tier.reference, ...Object.values(THEMED_BUILDS[tier.id])]) {
        expect(parseBuild(build.join(' ')), build.join(' ')).toHaveLength(tier.slots);
        expect(isWired(build), build.join(' ')).toBe(true);
        expect(new Set(build.map(base)).size).toBe(tier.slots);
      }
    }
  });

  it('compares every gun alone in the same barrel', () => {
    const guns = Object.values(MODULE_BLUEPRINTS).filter((bp) => bp.kind === 'projectile');
    for (const tier of TIERS) {
      const alone = gunSweep(tier).filter((s) => s.label === 'alone');
      expect(alone.map((s) => s.gun).sort()).toEqual(guns.map((g) => g.id).sort());
    }
  });

  it('draws random builds, and changes to them, that a player could own and that leave nothing idle', () => {
    const rng = createSeededRng(7);
    for (const tier of TIERS) {
      for (let i = 0; i < 40; i += 1) {
        const build = randomBuild(tier, rng);
        const changed = mutateBuild(build, rng);
        for (const ids of [build, changed]) {
          expect(ids).toHaveLength(tier.slots);
          expect(new Set(ids.map(base)).size).toBe(tier.slots);
          expect(ids.filter((id) => id.endsWith('+'))).toHaveLength(tier.upgrades);
          expect(isWired(ids)).toBe(true);
        }
        expect(changed).not.toEqual(build);
      }
    }
  });

  it('names a module that does not exist', () => {
    expect(() => parseBuild('twin_barrel rivet_blot')).toThrow('Unknown module: rivet_blot');
  });
});
