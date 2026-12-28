/** The barrels `npm run build-lab` flies: fixed gun comparisons, themed builds and random ones to improve on. */
import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { addOrFuseModuleInBarrel, rollModuleDraftChoices } from '../../src/game/ordnance/draftPool';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem, MODULE_BLUEPRINTS } from '../../src/game/ordnance/moduleCatalog';
import type {
  BarrelState,
  CastNode,
  ModuleArchetypeId,
  ModuleKind,
  RelicId,
  RetrofitId,
} from '../../src/game/types';
import { optimizeBarrelOrder, pickBestDraftChoice } from './barrelPolicy';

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

export interface ToBarrelOptions {
  slotCount?: number;
  retrofits?: readonly RetrofitId[];
  reserve?: LabBuild;
  /** Chamber index (0-based) for slot-based retrofits (phase 7). */
  retrofitSlots?: Readonly<Record<string, number>>;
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

/** The build each element is known for. Each should clearly beat the plain stack (decision `0057`). */
export const STANDOUT_BUILDS: Record<LabTierId, Record<LabElement, LabBuild>> = {
  early: {
    fire: build('burst_clock thermal_overpressure twin_barrel incendiary_flare'),
    frost: build('hoarfrost_needle on_shatter_trigger burst_clock glacial_pincer'),
    acid: build('burst_clock alkahest_catalyst twin_barrel vitriol_ampoule'),
    lightning: build('ricochet_fins homing_vane voltaic_choke ball_lightning'),
  },
  mid: {
    fire: build('twin_barrel burst_clock heavy_brass+ rapid_breech thermal_overpressure incendiary_flare+'),
    frost: build('hoarfrost_needle+ armor_shredder chain_letter burst_clock on_shatter_trigger glacial_pincer+'),
    acid: build('twin_barrel burst_clock heavy_brass+ rapid_breech alkahest_catalyst vitriol_ampoule+'),
    lightning: build('heavy_brass+ orbit_gimbal ring_volley burst_clock voltaic_choke arc_spark+'),
  },
  late: {
    fire: build('twin_barrel+ burst_clock heavy_brass+ rapid_breech tri_fan deadeye_lens thermal_overpressure+ incendiary_flare+'),
    frost: build('twin_barrel+ cryo_choke hoarfrost_needle+ burst_clock on_shatter_trigger heavy_brass+ funnel+ glacial_pincer+'),
    acid: build('orbit_gimbal+ burst_clock heavy_brass+ pierce_choke ring_volley deadeye_lens alkahest_catalyst+ vitriol_ampoule+'),
    lightning: build('twin_barrel+ deadeye_lens+ burst_clock arc_spark+ on_crit_trigger voltaic_choke heavy_brass+ clockwork_mine+'),
  },
};

/** Known high-leverage builds tracked across every lab run. */
export const REGRESSION_BUILDS: Record<LabTierId, Record<string, LabBuild>> = {
  early: {
    'flak-pincer': build('flak_canister tri_fan in_flight_trigger glacial_pincer'),
    'orbit ring': build('orbit_gimbal ring_volley burst_clock hoarfrost_needle'),
  },
  mid: {
    'ring pincer': build('burst_clock rivet_bolt on_hit_trigger ring_volley heavy_brass+ glacial_pincer+'),
    'copied burst': build('burst_clock+ ring_volley copy_press glacial_pincer+ in_flight_trigger flak_canister'),
  },
  late: {
    'ring saw': build(
      'ring_volley voltaic_choke homing_vane armor_shredder+ pierce_choke+ burst_clock+ thermal_overpressure+ sawtooth_disc+'
    ),
    'rivet bounce': build(
      'twin_barrel+ burst_clock ricochet_fins rivet_bolt+ on_bounce_trigger heavy_brass+ tri_fan rail_slug+'
    ),
    'homing needles': build(
      'twin_barrel+ armor_shredder homing_vane+ voltaic_choke deadeye_lens+ burst_clock+ thermal_overpressure+ hoarfrost_needle+'
    ),
    'orb storm': build('twin_barrel burst_clock ring_volley+ rivet_bolt+ on_bounce_trigger+ heavy_brass tri_fan ball_lightning+'),
    'lone orb': build(
      'ring_volley voltaic_choke homing_vane burst_clock+ ricochet_fins+ armor_shredder+ thermal_overpressure+ ball_lightning+'
    ),
    'returning orbs': build(
      'ring_volley voltaic_choke homing_vane thermal_overpressure+ ricochet_fins+ cryo_choke+ deadeye_lens+ ball_lightning+'
    ),
    'spare rails': build(
      'ring_volley+ burst_clock ricochet_fins rivet_bolt+ on_bounce_trigger thermal_overpressure+ hand_me_down rail_slug+'
    ),
    'turn takers': build(
      'hoarfrost_needle alkahest_catalyst+ heavy_brass+ voltaic_choke+ rapid_breech alternator thermal_overpressure+ rail_slug+'
    ),
    'returning rails': build(
      'hoarfrost_needle alkahest_catalyst+ heavy_brass+ voltaic_choke+ boomerang_vane alternator thermal_overpressure+ rail_slug+'
    ),
    'funnel nova': build('ring_volley+ cryo_choke hoarfrost_needle+ burst_clock heavy_brass+ on_expire_trigger funnel+ brass_nova+'),
    'acid ring': build(
      'orbit_gimbal+ burst_clock heavy_brass+ voltaic_choke ring_volley cryo_choke thermal_overpressure+ vitriol_ampoule+'
    ),
    'acid turns': build(
      'flak_canister alkahest_catalyst+ heavy_brass+ funnel+ pierce_choke alternator cryo_choke+ vitriol_ampoule+'
    ),
    'returning fan': build(
      'hoarfrost_needle alkahest_catalyst+ tri_fan+ heavy_brass+ boomerang_vane on_shatter_trigger thermal_overpressure+ rail_slug+'
    ),
    'icy pincer': build(
      'ring_volley+ rapid_breech hoarfrost_needle+ burst_clock on_shatter_trigger heavy_brass+ funnel+ glacial_pincer+'
    ),
    'ring beam': build(
      'ring_volley+ burst_clock ricochet_fins rivet_bolt+ on_bounce_trigger thermal_overpressure+ chain_letter prism_beam+'
    ),
  },
};

/** Barrels that give the wiring retrofits something to work on. The themed ones have a single chain. */
export const RETROFIT_BUILDS: Record<LabTierId, Record<string, LabBuild>> = {
  early: {
    'two guns': build('rivet_bolt heavy_brass twin_barrel hoarfrost_needle'),
    'wide ending': build('rivet_bolt on_hit_trigger rail_slug flak_canister'),
    'mods behind': build('rivet_bolt heavy_brass deadeye_lens rail_slug'),
  },
  mid: {
    'two guns': build('twin_barrel rivet_bolt+ heavy_brass+ deadeye_lens cryo_choke rail_slug'),
    'wide ending': build('rapid_breech rivet_bolt on_hit_trigger rail_slug+ heavy_brass+ flak_canister'),
    'mods behind': build('twin_barrel rivet_bolt+ heavy_brass+ deadeye_lens voltaic_choke hoarfrost_needle'),
  },
  late: {
    'two guns': build('twin_barrel+ rapid_breech+ rivet_bolt+ heavy_brass+ tri_fan deadeye_lens cryo_choke rail_slug+'),
    'wide ending': build('burst_clock rapid_breech+ rivet_bolt+ on_hit_trigger+ heavy_brass+ rail_slug+ tri_fan flak_canister'),
    'mods behind': build('twin_barrel+ burst_clock rivet_bolt+ heavy_brass+ deadeye_lens+ voltaic_choke tri_fan hoarfrost_needle+'),
    // Does nothing until Prismatic Chamber or Wing Rack brings the frost.
    'icy nova': build('boomerang_vane burst_clock+ tri_fan+ rivet_bolt+ on_shatter_trigger deadeye_lens thermal_overpressure+ brass_nova+'),
  },
};

/** What a sweep puts in the pouches when it names no reserve: Wing Rack needs mods there and Wing Guns needs guns. */
export function sweepReserve(retrofits: readonly RetrofitId[]): LabBuild {
  const rack = retrofits.includes('wing_rack');
  if (retrofits.includes('wing_guns')) return build(rack ? 'twin_barrel rail_slug+' : 'rail_slug+ heavy_brass+');
  return rack ? build('cryo_choke twin_barrel') : [];
}

const baseId = (entry: string) => entry.replace(/\+$/, '') as ModuleArchetypeId;
const kindOf = (entry: string): ModuleKind => MODULE_BLUEPRINTS[baseId(entry)].kind;

/** Reads a build typed on the command line. Names the first id that does not exist. */
export function parseBuild(text: string): LabBuild {
  const ids = text.trim().split(/[\s,]+/).filter(Boolean);
  if (ids.length === 0) throw new Error('Build is empty.');
  const unknown = ids.find((id) => !MODULE_BLUEPRINTS[baseId(id)]);
  if (unknown !== undefined) throw new Error(`Unknown module: ${unknown}`);
  if (ids.length > 8) throw new Error(`A barrel holds 8 modules, not ${ids.length}.`);
  return ids;
}

/** Reads reserve modules typed on the command line (e.g. `"heavy_brass+ tri_fan"`). */
export function parseReserve(text: string): LabBuild {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return parseBuild(trimmed);
}

/** Reads `--retrofit-slot` assignments like `double_stamped=3,prismatic_chamber=0`. */
export function parseRetrofitSlots(text: string): Record<string, number> {
  const result: Record<string, number> = {};
  const entries = text.trim().split(/[\s,]+/).filter(Boolean);
  for (const entry of entries) {
    const eq = entry.indexOf('=');
    if (eq <= 0 || eq === entry.length - 1) {
      throw new Error(`Invalid --retrofit-slot entry "${entry}". Expected id=slot (e.g. double_stamped=3).`);
    }
    const id = entry.slice(0, eq);
    const slot = Number(entry.slice(eq + 1));
    if (!Number.isInteger(slot) || slot < 0 || slot > 7) {
      throw new Error(`Invalid slot in --retrofit-slot "${entry}": expected an integer from 0 to 7.`);
    }
    result[id] = slot;
  }
  return result;
}

export function toBarrel(ids: LabBuild, opts: number | ToBarrelOptions = 8): BarrelState {
  const options: ToBarrelOptions = typeof opts === 'number' ? { slotCount: opts } : opts;
  const slotCount = options.slotCount ?? 8;
  const reserve = (options.reserve ?? []).map((id) => createModuleItem(baseId(id), id.endsWith('+')));
  const barrel: BarrelState = {
    slotCount,
    slots: Array.from({ length: slotCount }, (_, i) =>
      ids[i] ? createModuleItem(baseId(ids[i]), ids[i].endsWith('+')) : null
    ),
    enchantments: {},
    reserveCapacity: Math.max(2, reserve.length),
    reserve,
    retrofits: [...(options.retrofits ?? [])],
  };
  if (options.retrofitSlots && Object.keys(options.retrofitSlots).length > 0) {
    (barrel as BarrelState & { retrofitSlots?: Record<string, number> }).retrofitSlots = {
      ...options.retrofitSlots,
    };
  }
  return barrel;
}

/** Every module does something. */
export function isWired(ids: LabBuild, opts?: ToBarrelOptions): boolean {
  const plan = compileBarrelPlan(toBarrel(ids, opts));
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

/** Rares are left out unless a hunt asks for them: a run cannot count on one. */
const isCommon = (id: string) => !MODULE_BLUEPRINTS[id as ModuleArchetypeId].rare;
/** Share of gaps with no trigger, so guns that take turns (and what works on them) are flown too. */
const LOOSE_GAPS = 0.25;

export const LAB_ELEMENTS = ['fire', 'frost', 'acid', 'lightning'] as const;
export type LabElement = (typeof LAB_ELEMENTS)[number];

const elementsOf = (entry: string): LabElement[] =>
  LAB_ELEMENTS.filter((el) => MODULE_BLUEPRINTS[baseId(entry)].tags.some((tag) => tag.startsWith(`${el}_`)));

/** Built on one element: a gun of it, one more module of it, and nothing of another. */
export function isElementBuild(ids: LabBuild, element: LabElement): boolean {
  const own = ids.filter((id) => elementsOf(id).includes(element));
  return (
    own.length >= 2 &&
    own.some((id) => kindOf(id) === 'projectile') &&
    ids.every((id) => own.includes(id) || elementsOf(id).length === 0)
  );
}

const fitsElement = (ids: LabBuild, element?: LabElement) => !element || isElementBuild(ids, element);
/** Whether a module belongs in a build of one element: its own, or none. */
const mayHold = (id: string, element?: LabElement) =>
  !element || elementsOf(id).every((el) => el === element);

/** A barrel with every slot filled and no module twice, as a careful player would wire it. Holds all of `forced`. */
export function randomBuild(tier: LabTier, rng: () => number, forced: LabBuild = [], element?: LabElement): LabBuild {
  for (;;) {
    const gunCount = 1 + Math.floor(rng() * tier.maxGuns);
    const draw = (from: readonly string[], count: number) => {
      const wanted = shuffle(forced.map(baseId).filter((id) => from.includes(id)), rng);
      const left = shuffle(from.filter((id) => isCommon(id) && mayHold(id, element) && !wanted.includes(id as ModuleArchetypeId)), rng);
      return shuffle([...wanted, ...left].slice(0, count), rng);
    };
    const gaps = Array.from({ length: gunCount - 1 }, () => rng() >= LOOSE_GAPS);
    const linked = gaps.filter(Boolean).length;
    const guns = draw(GUNS, gunCount);
    const triggers = draw(TRIGGERS, linked);
    const groups: string[][] = guns.map(() => []);
    for (const mod of draw(MODIFIERS, tier.slots - gunCount - linked)) pick(groups, rng).push(mod);
    const ids = guns.flatMap((gun, i) => [...(i > 0 && gaps[i - 1] ? [triggers.pop()!] : []), ...groups[i], gun]);
    const upgraded = new Set(draw(ids, tier.upgrades));
    const result = ids.map((id) => (upgraded.has(id) ? `${id}+` : id));
    if (holdsAll(result, forced) && fitsElement(result, element) && isWired(result)) return result;
  }
}

const holdsAll = (ids: LabBuild, forced: LabBuild) => forced.every((f) => ids.some((id) => baseId(id) === baseId(f)));

function shuffle<T>(xs: readonly T[], rng: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The build with every module of `forced` swapped in somewhere, or null when no try is wired. */
export function withForced(ids: LabBuild, forced: LabBuild, rng: () => number): LabBuild | null {
  if (holdsAll(ids, forced)) return ids;
  for (let tries = 0; tries < 60; tries += 1) {
    const next = [...ids];
    for (const id of forced) {
      const at = Math.floor(rng() * next.length);
      next[at] = `${baseId(id)}${next[at].endsWith('+') ? '+' : ''}`;
    }
    const isUnique = new Set(next.map(baseId)).size === next.length;
    if (isUnique && holdsAll(next, forced) && isWired(next)) return next;
  }
  return null;
}

/** The same build with one module replaced by another of its kind, or two of them swapped. `forced` stays in. */
export function mutateBuild(ids: LabBuild, rng: () => number, forced: LabBuild = [], element?: LabElement): LabBuild {
  for (;;) {
    const next = [...ids];
    const at = Math.floor(rng() * next.length);
    if (rng() < 0.3) {
      const other = Math.floor(rng() * next.length);
      [next[at], next[other]] = [next[other], next[at]];
    } else {
      const pool = [GUNS, TRIGGERS, MODIFIERS].find((group) => group.includes(baseId(next[at])))!;
      const replacement = pick(pool.filter((id) => isCommon(id) && mayHold(id, element)), rng);
      if (next.some((id) => baseId(id) === replacement)) continue;
      next[at] = next[at].endsWith('+') ? `${replacement}+` : replacement;
    }
    if (next.join() !== ids.join() && holdsAll(next, forced) && fitsElement(next, element) && isWired(next)) return next;
  }
}

export function describeBuild(ids: LabBuild): string {
  return ids.map((id) => MODULE_BLUEPRINTS[baseId(id)].shortLabel + (id.endsWith('+') ? '⁺' : '')).join(' · ');
}

export const FIXED_SLOT_RULES = [
  'first slot',
  'last slot',
  'first gap',
  'last gap',
  'before strongest gun',
  'before last gun',
] as const;

export type FixedSlotRule = (typeof FIXED_SLOT_RULES)[number];

export interface RankedPosition {
  pos: number;
  build: LabBuild;
  estimatedDps: number;
}

/** Drafts a seeded barrel with `tier.slots - 1` filled chambers using the real draft pool and policy. */
export function draftBarrelForBestSlot(
  tier: LabTier,
  excludeModuleId: ModuleArchetypeId,
  rng: () => number,
  relicIds: readonly RelicId[] = []
): LabBuild {
  const targetFilled = tier.slots - 1;
  const pool = ALL_MODULE_ARCHETYPE_IDS.filter((id) => id !== excludeModuleId);
  let barrel: BarrelState = {
    slotCount: tier.slots,
    slots: Array.from({ length: tier.slots }, () => null),
    enchantments: {},
    reserveCapacity: 2,
    reserve: [],
    retrofits: [],
  };

  const countFilled = (b: BarrelState) => b.slots.slice(0, b.slotCount).filter(Boolean).length;
  const countUpgraded = (b: BarrelState) => b.slots.slice(0, b.slotCount).filter((m) => m?.upgraded).length;

  for (let step = 0; step < 24 && countFilled(barrel) < targetFilled; step += 1) {
    const choices = rollModuleDraftChoices({
      barrel,
      relicIds,
      pool,
      isFirstDraft: step === 0,
      guaranteeUpgraded: tier.upgrades > 0 && step >= 2 && countUpgraded(barrel) < tier.upgrades,
      rng,
    });
    const chosen = pickBestDraftChoice(barrel, choices, relicIds, 1);
    if (!chosen) break;
    const added = addOrFuseModuleInBarrel(barrel, chosen);
    if (added.result === 'full') break;
    barrel = optimizeBarrelOrder(added.barrel, relicIds, 1);
  }

  return barrel.slots
    .slice(0, barrel.slotCount)
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
    .map((m) => (m.upgraded ? `${m.archetypeId}+` : m.archetypeId));
}

function collectNodes(nodes: readonly CastNode[], out: CastNode[]): void {
  for (const node of nodes) {
    out.push(node);
    for (const trig of node.triggers) {
      collectNodes([trig.payload], out);
    }
  }
}

/** Computes the insertion index for each fixed placement heuristic on `baseBuild`. */
export function getFixedRulePositions(
  baseBuild: LabBuild,
  opts?: ToBarrelOptions,
  relicIds: readonly RelicId[] = []
): Record<FixedSlotRule, number | null> {
  const gunIndices = baseBuild
    .map((entry, idx) => (kindOf(entry) === 'projectile' ? idx : -1))
    .filter((idx) => idx >= 0);

  let strongestGunIdx: number | null = gunIndices[0] ?? null;
  if (gunIndices.length > 1) {
    const plan = compileBarrelPlan(toBarrel(baseBuild, { ...opts, slotCount: Math.max(8, baseBuild.length) }), relicIds);
    const allNodes: CastNode[] = [];
    for (const block of plan.blocks) collectNodes(block.rootNodes, allNodes);
    let bestScore = -1;
    for (const node of allNodes) {
      const score = (node.damage * node.count * Math.max(1, node.burstRepeats)) / Math.max(0.05, node.fireIntervalSec);
      if (score > bestScore && gunIndices.includes(node.sourceSlotIndex)) {
        bestScore = score;
        strongestGunIdx = node.sourceSlotIndex;
      }
    }
  }

  return {
    'first slot': 0,
    'last slot': baseBuild.length,
    'first gap': gunIndices.length >= 2 ? gunIndices[0] + 1 : null,
    'last gap': gunIndices.length >= 2 ? gunIndices[gunIndices.length - 2] + 1 : null,
    'before strongest gun': strongestGunIdx,
    'before last gun': gunIndices.length >= 1 ? gunIndices[gunIndices.length - 1] : null,
  };
}

/** Ranks every legal insertion position of `moduleEntry` in `baseBuild` by `estimatedDps`. */
export function rankModulePositions(
  baseBuild: LabBuild,
  moduleEntry: string,
  opts?: ToBarrelOptions,
  relicIds: readonly RelicId[] = []
): RankedPosition[] {
  const ranked: RankedPosition[] = [];
  for (let pos = 0; pos <= baseBuild.length; pos += 1) {
    const candidate = [...baseBuild.slice(0, pos), moduleEntry, ...baseBuild.slice(pos)];
    const plan = compileBarrelPlan(
      toBarrel(candidate, { ...opts, slotCount: Math.max(8, candidate.length) }),
      relicIds
    );
    const isLegal = !plan.unusedSlotIndices.includes(pos) && !plan.unwiredTriggerIndices.includes(pos);
    if (!isLegal) continue;
    ranked.push({ pos, build: candidate, estimatedDps: plan.estimatedDps });
  }
  return ranked.sort((a, b) => b.estimatedDps - a.estimatedDps || a.pos - b.pos);
}

/** Picks the unique positions to fly: best 3, middle, worst, plus any legal fixed-rule positions. */
export function pickPositionsToFly(
  ranked: readonly RankedPosition[],
  rulePositions: Record<FixedSlotRule, number | null>
): number[] {
  if (ranked.length === 0) return [];
  const legalSet = new Set(ranked.map((r) => r.pos));
  const picked = new Set<number>();
  for (const r of ranked.slice(0, 3)) picked.add(r.pos);
  picked.add(ranked[Math.floor(ranked.length / 2)].pos);
  picked.add(ranked[ranked.length - 1].pos);
  for (const pos of Object.values(rulePositions)) {
    if (pos !== null && legalSet.has(pos)) picked.add(pos);
  }
  return [...picked];
}
