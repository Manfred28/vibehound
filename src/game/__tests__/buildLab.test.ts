import { describe, expect, it } from 'vitest';
import {
  draftBarrelForBestSlot,
  getFixedRulePositions,
  gunSweep,
  isWired,
  LAB_TIERS,
  mutateBuild,
  parseBuild,
  parseReserve,
  parseRetrofitSlots,
  pickPositionsToFly,
  randomBuild,
  rankModulePositions,
  REGRESSION_BUILDS,
  THEMED_BUILDS,
  toBarrel,
} from '../../../scripts/lib/labBuilds';
import { MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { createSeededRng } from '../runMap/mapGenerator';

const TIERS = Object.values(LAB_TIERS);
const base = (id: string) => id.replace('+', '');

describe('build lab barrels', () => {
  it('fills every slot of the reference, themed, and regression builds with modules that work', () => {
    for (const tier of TIERS) {
      const builds = [
        tier.reference,
        ...Object.values(THEMED_BUILDS[tier.id]),
        ...Object.values(REGRESSION_BUILDS[tier.id]),
      ];
      for (const build of builds) {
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

  it('parses reserve modules and retrofit slot assignments and wires them into toBarrel', () => {
    const reserve = parseReserve('heavy_brass+ tri_fan');
    expect(reserve).toEqual(['heavy_brass+', 'tri_fan']);
    expect(parseReserve('   ')).toEqual([]);

    const slots = parseRetrofitSlots('double_stamped=3,prismatic_chamber=0');
    expect(slots).toEqual({ double_stamped: 3, prismatic_chamber: 0 });
    expect(() => parseRetrofitSlots('double_stamped=8')).toThrow('0 to 7');
    expect(() => parseRetrofitSlots('bad_entry')).toThrow('Expected id=slot');

    const barrel = toBarrel(['twin_barrel', 'rivet_bolt'], {
      retrofits: ['overclocked_barrel', 'wing_guns'],
      reserve: ['heavy_brass+', 'tri_fan', 'rail_slug'],
      retrofitSlots: slots,
    });
    expect(barrel.retrofits).toEqual(['overclocked_barrel', 'wing_guns']);
    expect(barrel.reserve).toHaveLength(3);
    expect(barrel.reserveCapacity).toBe(3);
    expect(barrel.reserve[0].archetypeId).toBe('heavy_brass');
    expect(barrel.reserve[0].upgraded).toBe(true);
    expect((barrel as { retrofitSlots?: Record<string, number> }).retrofitSlots).toEqual(slots);
  });

  it('drafts seeded barrels, ranks legal positions, and selects positions for the best-slot test', () => {
    const rng = createSeededRng(42);
    const drafted = draftBarrelForBestSlot(LAB_TIERS.mid, 'heavy_brass', rng);
    expect(drafted).toHaveLength(LAB_TIERS.mid.slots - 1);
    expect(drafted.every((id) => base(id) !== 'heavy_brass')).toBe(true);

    const twoGun = parseBuild('twin_barrel rivet_bolt on_hit_trigger heavy_brass rail_slug');
    const ranked = rankModulePositions(twoGun, 'deadeye_lens');
    expect(ranked.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < ranked.length; i += 1) {
      expect(ranked[i - 1].estimatedDps).toBeGreaterThanOrEqual(ranked[i].estimatedDps);
    }

    const rules = getFixedRulePositions(twoGun);
    expect(rules['first slot']).toBe(0);
    expect(rules['last slot']).toBe(twoGun.length);
    expect(rules['first gap']).toBe(2);
    expect(rules['last gap']).toBe(2);
    expect(rules['before last gun']).toBe(4);
    expect(rules['before strongest gun']).not.toBeNull();

    const toFly = pickPositionsToFly(ranked, rules);
    expect(toFly).toContain(ranked[0].pos);
    expect(toFly).toContain(ranked[Math.floor(ranked.length / 2)].pos);
    expect(toFly).toContain(ranked[ranked.length - 1].pos);
  });
});
