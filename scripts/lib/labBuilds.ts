/** The barrels `npm run build-lab` flies: fixed gun comparisons, themed builds and random ones to improve on. */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem, MODULE_BLUEPRINTS } from '../../src/game/ordnance/moduleCatalog';
import type { BarrelState, ModuleArchetypeId, ModuleKind } from '../../src/game/types';

/** Module ids from left to right, a trailing `+` for the upgraded version. */
export type LabBuild = readonly string[];

export type LabTierId = 'early' | 'mid' | 'late';

export interface LabTier {
  id: LabTierId;
  act: 1 | 2 | 3;
  slots: 4 | 6 | 8;
  /** Upgraded modules in a random build. */
  upgrades: number;
  maxGuns: number;
  /** One gun with plain modifiers. Every other build is measured against it. */
  reference: LabBuild;
  /** `GUN` is replaced by each gun in turn. */
  gunBarrels: { label: string; barrel: LabBuild }[];
}

const build = (text: string): LabBuild => text.split(' ');

export const LAB_TIERS: Record<LabTierId, LabTier> = {
  early: {
    id: 'early',
    act: 1,
    slots: 4,
    upgrades: 0,
    maxGuns: 2,
    reference: build('twin_barrel heavy_brass rapid_breech rivet_bolt'),
    gunBarrels: [{ label: 'alone', barrel: build('twin_barrel heavy_brass rapid_breech GUN') }],
  },
  mid: {
    id: 'mid',
    act: 2,
    slots: 6,
    upgrades: 2,
    maxGuns: 2,
    reference: build('twin_barrel heavy_brass+ rapid_breech armor_shredder deadeye_lens rivet_bolt+'),
    gunBarrels: [
      { label: 'alone', barrel: build('twin_barrel heavy_brass+ rapid_breech armor_shredder deadeye_lens GUN+') },
      { label: 'linked', barrel: build('rapid_breech rivet_bolt on_hit_trigger twin_barrel heavy_brass+ GUN+') },
    ],
  },
  late: {
    id: 'late',
    act: 3,
    slots: 8,
    upgrades: 5,
    maxGuns: 3,
    reference: build('twin_barrel+ tri_fan burst_clock heavy_brass+ rapid_breech+ deadeye_lens+ armor_shredder rivet_bolt+'),
    gunBarrels: [
      {
        label: 'alone',
        barrel: build('twin_barrel+ tri_fan burst_clock heavy_brass+ rapid_breech+ deadeye_lens+ armor_shredder GUN+'),
      },
      {
        label: 'linked',
        barrel: build('burst_clock rapid_breech+ rivet_bolt+ on_hit_trigger+ twin_barrel+ tri_fan heavy_brass+ GUN+'),
      },
    ],
  },
};

/** Builds that read well on the cards. One that falls behind the reference needs help. */
export const THEMED_BUILDS: Record<LabTierId, Record<string, LabBuild>> = {
  early: {
    fire: build('twin_barrel thermal_overpressure rapid_breech incendiary_flare'),
    frost: build('twin_barrel cryo_choke rapid_breech hoarfrost_needle'),
    acid: build('vitriol_ampoule on_hit_trigger twin_barrel blight_wasp'),
    lightning: build('twin_barrel deadeye_lens voltaic_choke arc_spark'),
    bounce: build('twin_barrel sawtooth_disc on_bounce_trigger rail_slug'),
    crit: build('deadeye_lens rivet_bolt on_crit_trigger rail_slug'),
  },
  mid: {
    fire: build('twin_barrel incendiary_flare+ on_hit_trigger thermal_overpressure heavy_brass napalm_canister+'),
    frost: build('twin_barrel cryo_choke hoarfrost_needle+ on_shatter_trigger heavy_brass glacial_pincer+'),
    acid: build('twin_barrel vitriol_ampoule+ on_hit_trigger alkahest_catalyst tri_fan blight_wasp+'),
    lightning: build('twin_barrel deadeye_lens+ arc_spark+ on_crit_trigger voltaic_choke ball_lightning'),
    bounce: build('twin_barrel ricochet_fins sawtooth_disc+ on_bounce_trigger heavy_brass rail_slug+'),
    crit: build('twin_barrel deadeye_lens+ rivet_bolt on_crit_trigger heavy_brass rail_slug+'),
    mines: build('rapid_breech homing_wasp on_expire_trigger twin_barrel heavy_brass+ clockwork_mine+'),
    orbit: build('twin_barrel heavy_brass+ tri_fan rapid_breech orbit_gimbal flak_canister+'),
  },
  late: {
    fire: build('twin_barrel+ burst_clock incendiary_flare+ on_hit_trigger thermal_overpressure+ heavy_brass+ tri_fan napalm_canister+'),
    frost: build('twin_barrel+ cryo_choke burst_clock hoarfrost_needle+ on_shatter_trigger heavy_brass+ tri_fan+ glacial_pincer+'),
    acid: build('twin_barrel+ burst_clock vitriol_ampoule+ on_hit_trigger alkahest_catalyst+ heavy_brass tri_fan+ blight_wasp+'),
    lightning: build('twin_barrel+ deadeye_lens+ burst_clock arc_spark+ on_crit_trigger voltaic_choke heavy_brass+ ball_lightning+'),
    bounce: build('twin_barrel+ ricochet_fins burst_clock sawtooth_disc+ on_bounce_trigger heavy_brass+ tri_fan rail_slug+'),
    crit: build('twin_barrel+ deadeye_lens+ burst_clock rivet_bolt on_crit_trigger heavy_brass+ tri_fan rail_slug+'),
    mines: build('rapid_breech burst_clock homing_wasp+ on_expire_trigger twin_barrel+ tri_fan heavy_brass+ clockwork_mine+'),
    orbit: build('twin_barrel+ heavy_brass+ tri_fan rapid_breech+ burst_clock deadeye_lens orbit_gimbal+ flak_canister+'),
  },
};

const baseId = (entry: string) => entry.replace(/\+$/, '') as ModuleArchetypeId;
const kindOf = (entry: string): ModuleKind => MODULE_BLUEPRINTS[baseId(entry)].kind;

/** Reads a build typed on the command line. Names the first id that does not exist. */
export function parseBuild(text: string): LabBuild {
  const ids = text.trim().split(/[\s,]+/);
  const unknown = ids.find((id) => !MODULE_BLUEPRINTS[baseId(id)]);
  if (unknown !== undefined) throw new Error(`Unknown module: ${unknown}`);
  if (ids.length > 8) throw new Error(`A barrel holds 8 modules, not ${ids.length}.`);
  return ids;
}

export function toBarrel(ids: LabBuild, slotCount = 8): BarrelState {
  return {
    slotCount,
    slots: Array.from({ length: slotCount }, (_, i) =>
      ids[i] ? createModuleItem(baseId(ids[i]), ids[i].endsWith('+')) : null
    ),
    enchantments: {},
    reserveCapacity: 2,
    reserve: [],
    retrofits: [],
  };
}

/** Every module does something. */
export function isWired(ids: LabBuild): boolean {
  const plan = compileBarrelPlan(toBarrel(ids));
  return plan.blocks.length > 0 && plan.unusedSlotIndices.length + plan.unwiredTriggerIndices.length === 0;
}

const pick = <T>(xs: readonly T[], rng: () => number): T => xs[Math.floor(rng() * xs.length)];
const GUNS = ALL_MODULE_ARCHETYPE_IDS.filter((id) => kindOf(id) === 'projectile');
const TRIGGERS = ALL_MODULE_ARCHETYPE_IDS.filter((id) => kindOf(id) === 'trigger');
const MODIFIERS = ALL_MODULE_ARCHETYPE_IDS.filter((id) => kindOf(id) === 'modifier' || kindOf(id) === 'multicast');

export function gunSweep(tier: LabTier): { label: string; gun: ModuleArchetypeId; build: LabBuild }[] {
  return tier.gunBarrels.flatMap(({ label, barrel }) =>
    GUNS.map((gun) => ({ label, gun, build: barrel.map((id) => id.replace('GUN', gun)) }))
      // The linked barrel starts with a Rivet Bolt, and a real one cannot hold the same `+` twice.
      .filter(({ build: ids }) => new Set(ids.map(baseId)).size === ids.length && isWired(ids))
  );
}

/** A linked chain with every slot filled and no module twice, as a careful player would wire it. */
export function randomBuild(tier: LabTier, rng: () => number): LabBuild {
  for (;;) {
    const gunCount = 1 + Math.floor(rng() * tier.maxGuns);
    const draw = (from: readonly string[], count: number) => {
      const left = [...from];
      return Array.from({ length: count }, () => left.splice(Math.floor(rng() * left.length), 1)[0]);
    };
    const guns = draw(GUNS, gunCount);
    const triggers = draw(TRIGGERS, gunCount - 1);
    const groups: string[][] = guns.map(() => []);
    for (const mod of draw(MODIFIERS, tier.slots - gunCount * 2 + 1)) pick(groups, rng).push(mod);
    const ids = guns.flatMap((gun, i) => [...(i > 0 ? [triggers[i - 1]] : []), ...groups[i], gun]);
    const upgraded = new Set(draw(ids, tier.upgrades));
    const result = ids.map((id) => (upgraded.has(id) ? `${id}+` : id));
    if (isWired(result)) return result;
  }
}

/** The same build with one module replaced by another of its kind, or two of them swapped. */
export function mutateBuild(ids: LabBuild, rng: () => number): LabBuild {
  for (;;) {
    const next = [...ids];
    const at = Math.floor(rng() * next.length);
    if (rng() < 0.3) {
      const other = Math.floor(rng() * next.length);
      [next[at], next[other]] = [next[other], next[at]];
    } else {
      const pool = [GUNS, TRIGGERS, MODIFIERS].find((group) => group.includes(baseId(next[at])))!;
      const replacement = pick(pool, rng);
      if (next.some((id) => baseId(id) === replacement)) continue;
      next[at] = next[at].endsWith('+') ? `${replacement}+` : replacement;
    }
    if (next.join() !== ids.join() && isWired(next)) return next;
  }
}

export function describeBuild(ids: LabBuild): string {
  return ids.map((id) => MODULE_BLUEPRINTS[baseId(id)].shortLabel + (id.endsWith('+') ? '⁺' : '')).join(' · ');
}
