/**
 * Looks for builds that are far too strong or too weak (docs/VERIFICATION_RULES.md).
 *
 * Per tier it compares every gun in the same barrel, flies themed and regression builds, then flies random
 * builds and keeps improving the best of both.
 *
 * Flags:
 *   --tier early,mid,late         picks tiers
 *   --hunt N                      random builds per tier (0 skips hunt)
 *   --seed N                      hunts other random builds
 *   --with a,b                    every hunted build holds these modules (the only way to hunt with rares)
 *   --element fire|frost|acid|lightning  hunts builds of that element alone, by boss damage
 *   --asc N                       Ascension rank 0..6
 *   --build "twin_barrel ..."     flies one barrel against each tier's reference
 *   --patch '{...}'               tries catalog numbers without editing them
 *   --retrofits a,b               equips airframe retrofits (reference flies without them)
 *   --relics x,y                  equips relics (reference flies without them)
 *   --reserve "heavy_brass+ ..."  fills the Wing Reserve (reference flies without it)
 *   --retrofit-slot id=slot       sets the 0-based chamber for a slot-based retrofit
 *   --squad-hull 1.5              scales squad cat hull
 *   --squad-ward 0.8              seconds of arrival ward on squad cats
 *   --sweep retrofits|relics      flies ref, themed, and top 8 hunt builds with each item
 *   --sweep pairs                 flies them with every two retrofits a run can own together (Act 3 unless --tier);
 *                                 with --build it flies them on that barrel only
 *   --best-slot <module>          tests whether a module's best slot varies across 60 drafted barrels
 */
import { MODULE_BLUEPRINTS } from '../src/game/ordnance/moduleCatalog';
import { RELIC_CATALOG } from '../src/game/relics/relicCatalog';
import { createSeededRng } from '../src/game/runMap/mapGenerator';
import type { AscensionLevel, ModuleArchetypeId, RelicId, RetrofitId } from '../src/game/types';
import { AIRFRAME_RETROFITS, ALL_RETROFIT_IDS, canFitRetrofitAt, isRetrofitEligible } from '../src/game/upgrades/airframeRetrofits';
import { printTable } from './lib/combatReport';
import { runJobs } from './lib/jobPool';
import {
  describeBuild,
  draftBarrelForBestSlot,
  FIXED_SLOT_RULES,
  type FixedSlotRule,
  getFixedRulePositions,
  gunSweep,
  isElementBuild,
  isWired,
  LAB_ELEMENTS,
  LAB_TIERS,
  type LabBuild,
  type LabElement,
  type LabTier,
  type LabTierId,
  mutateBuild,
  parseBuild,
  parseReserve,
  parseRetrofitSlots,
  pickPositionsToFly,
  randomBuild,
  rankModulePositions,
  REGRESSION_BUILDS,
  STANDOUT_BUILDS,
  RETROFIT_BUILDS,
  sweepReserve,
  THEMED_BUILDS,
  toBarrel,
  withForced,
} from './lib/labBuilds';
import { type BlueprintPatch, type LabJob, type LabResult, POP_SEC } from './lib/labWorker';

/** A finished combo may beat a plain one-gun stack by this much. */
const MAX_BOSS_RATIO = 5;
/** Ceiling with retrofits or relics equipped. */
const MAX_AUGMENTED_RATIO = 6;
/** A build that reads well on the cards should not fall further below the stack than this. */
const MIN_THEME_RATIO = 0.8;
/** The build an element is known for should beat the stack by this much. */
const MIN_STANDOUT_RATIO = 1.5;
/** Share of cats that may die before they get to do anything. */
const MAX_POPPED = 0.8;
/** How far one gun may be from the middle gun in the same barrel. */
const GUN_RANGE = [0.5, 1.75] as const;

/** Best-slot test thresholds. */
const BEST_SLOT_BARRELS = 60;
const BEST_SLOT_MAX_RULE_RATE = 0.6;
const BEST_SLOT_MIN_MID_GAIN = 1.15;
const BEST_SLOT_TIE_TOLERANCE = 0.98;

/** Three bosses, so a build that only suits one does not win. */
const HUNT_SEEDS = [71, 83, 97];
/** Winners are flown again here, so a lucky fight does not count. */
const REPORT_SEEDS = [211, 223, 227, 229];
const HUNT_ROUNDS = 4;
const PARENTS = 12;
const CHILDREN = 5;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const flag = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const flagsAll = (name: string): string[] => {
  const values: string[] = [];
  for (let i = 0; i < process.argv.length - 1; i += 1) {
    if (process.argv[i] === name) values.push(process.argv[i + 1]);
  }
  return values;
};

const huntSize = Number(flag('--hunt') ?? 120);
const huntSeed = Number(flag('--seed') ?? 4242);
const ascension = Number(flag('--asc') ?? 0) as AscensionLevel;
const squadHull = Number(flag('--squad-hull') ?? 1);
const squadWard = Number(flag('--squad-ward') ?? 0);
const sweepMode = flag('--sweep');
// The second retrofit comes from the Act 2 boss, so pairs only fly in Act 3.
const tierIds = (flag('--tier') ?? (sweepMode === 'pairs' ? 'late' : 'early,mid,late')).split(',') as LabTierId[];
const bestSlotArg = flag('--best-slot');

if (!(squadHull > 0)) fail('--squad-hull needs a number above 0.');
if (!Number.isFinite(squadWard) || squadWard < 0) fail('--squad-ward needs a number >= 0.');
if (tierIds.some((id) => !LAB_TIERS[id])) fail('--tier takes early, mid and late.');
if (!Number.isInteger(huntSize) || huntSize < 0) fail('--hunt needs a whole number.');
if (![0, 1, 2, 3, 4, 5, 6].includes(ascension)) fail('--asc needs a rank from 0 to 6.');
if (sweepMode !== undefined && !['retrofits', 'relics', 'pairs'].includes(sweepMode)) {
  fail('--sweep takes retrofits, relics or pairs.');
}

function readRetrofits(): RetrofitId[] {
  const raw = flag('--retrofits');
  if (!raw) return [];
  const ids = raw.split(/[\s,]+/).filter(Boolean) as RetrofitId[];
  for (const id of ids) {
    if (!AIRFRAME_RETROFITS[id]) fail(`Unknown retrofit in --retrofits: ${id}`);
  }
  return ids;
}

function readRelics(): RelicId[] {
  const raw = flag('--relics');
  if (!raw) return [];
  const ids = raw.split(/[\s,]+/).filter(Boolean) as RelicId[];
  for (const id of ids) {
    if (!RELIC_CATALOG[id]) fail(`Unknown relic in --relics: ${id}`);
  }
  return ids;
}

function readReserve(): LabBuild {
  const raw = flag('--reserve');
  if (!raw) return [];
  try {
    return parseReserve(raw);
  } catch (error) {
    fail((error as Error).message);
  }
}

function readRetrofitSlots(): Record<string, number> {
  const entries = flagsAll('--retrofit-slot');
  const merged: Record<string, number> = {};
  for (const raw of entries) {
    try {
      Object.assign(merged, parseRetrofitSlots(raw));
    } catch (error) {
      fail((error as Error).message);
    }
  }
  return merged;
}

function readPatch(): BlueprintPatch | undefined {
  const text = flag('--patch');
  if (!text) return undefined;
  const patch = JSON.parse(text) as BlueprintPatch;
  // A blueprint only lists the numbers it uses, so a key counts as known if any module has it.
  const known = new Set(Object.values(MODULE_BLUEPRINTS).flatMap((bp) => Object.keys(bp)));
  for (const [id, changes] of Object.entries(patch)) {
    if (!MODULE_BLUEPRINTS[id as ModuleArchetypeId]) fail(`Unknown module in --patch: ${id}`);
    for (const key of Object.keys(changes)) {
      if (!known.has(key)) fail(`No module has a number called ${key}.`);
    }
  }
  return patch;
}

const retrofits = readRetrofits();
const relics = readRelics();
const reserve = readReserve();
const retrofitSlots = readRetrofitSlots();
const patch = readPatch();
/** Modules every hunted build must hold. */
const forced: LabBuild = flag('--with') ? parseBuild(flag('--with')!.replaceAll(',', ' ')) : [];

const element = flag('--element') as LabElement | undefined;
if (element && !LAB_ELEMENTS.includes(element)) fail('--element takes fire, frost, acid or lightning.');

interface FlyOverrides {
  retrofits?: RetrofitId[];
  relics?: RelicId[];
  reserve?: LabBuild;
  retrofitSlots?: Record<string, number>;
  patch?: BlueprintPatch;
  applyToReference?: boolean;
}

/** The reference flies without patches, retrofits, relics or reserve, so ratios compare against the plain stack. */
const fly = (
  tier: LabTier,
  builds: LabBuild[],
  bossSeeds = REPORT_SEEDS,
  squadSeeds = REPORT_SEEDS,
  overrides?: FlyOverrides
) => {
  const useRetrofits = overrides?.retrofits ?? retrofits;
  const useRelics = overrides?.relics ?? relics;
  const useReserve = overrides?.reserve ?? reserve;
  const useRetrofitSlots = overrides?.retrofitSlots ?? retrofitSlots;
  const usePatch = overrides?.patch ?? patch;
  const applyToRef = overrides?.applyToReference ?? false;

  return runJobs<LabJob, LabResult>(
    'labWorker.ts',
    builds.map((build) => {
      const stripAugments = !applyToRef && build === tier.reference;
      return {
        build,
        act: tier.act,
        ascension,
        bossSeeds,
        squadSeeds,
        patch: stripAugments ? undefined : usePatch,
        retrofits: stripAugments ? [] : useRetrofits,
        relics: stripAugments ? [] : useRelics,
        reserve: stripAugments ? [] : useReserve,
        retrofitSlots: stripAugments ? undefined : useRetrofitSlots,
        squadHull,
        squadWard,
      };
    })
  );
};

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const times = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}x`;
const gainText = (n: number) => `${n.toFixed(2)}x`;
const percent = (n: number) => `${Math.round(n * 100)}%`;
const cells = (r: LabResult, compareTo: number) => [
  String(Math.round(r.bossDps)),
  times(r.bossDps / compareTo),
  `${r.catLife.toFixed(1)}s`,
  percent(r.popped),
  `${Math.round(r.clearSec)}s`,
  String(Math.round(r.hullLost)),
];
const COLUMNS = ['boss DPS', 'ratio', 'cat lives', 'popped', 'clear', 'hull lost'];

function verdict(r: LabResult, reference: LabResult, themed = false): string {
  const ratio = r.bossDps / reference.bossDps;
  const limit = retrofits.length > 0 || relics.length > 0 ? MAX_AUGMENTED_RATIO : MAX_BOSS_RATIO;
  const notes: string[] = [];
  if (ratio > limit) notes.push('TOO STRONG');
  if (themed && ratio < MIN_THEME_RATIO) notes.push('WEAK');
  if (r.popped > MAX_POPPED) notes.push('POPS SQUADS');
  return notes.join(', ');
}

function tierHeaderNote(): string {
  const parts: string[] = [];
  if (patch) parts.push('PATCHED');
  if (retrofits.length > 0) parts.push(`retrofits=${retrofits.join(',')}`);
  if (relics.length > 0) parts.push(`relics=${relics.join(',')}`);
  if (reserve.length > 0) parts.push(`reserve=${reserve.join(',')}`);
  if (Object.keys(retrofitSlots).length > 0) {
    parts.push(
      `slots=${Object.entries(retrofitSlots)
        .map(([k, v]) => `${k}=${v}`)
        .join(',')}`
    );
  }
  if (squadHull !== 1) parts.push(`squad hull ${squadHull}x`);
  if (squadWard > 0) parts.push(`ward ${squadWard}s`);
  return parts.length > 0 ? `, ${parts.join(', ')}` : '';
}

async function reportGuns(tier: LabTier): Promise<void> {
  const sweep = gunSweep(tier);
  const results = await fly(tier, sweep.map((s) => s.build));
  for (const { label } of tier.gunBarrels) {
    const rows = sweep.map((s, i) => ({ ...s, result: results[i] })).filter((s) => s.label === label);
    const middle = median(rows.map((r) => r.result.bossDps));
    console.log(`\nEvery gun ${label} in the same barrel (ratio: to the middle gun)`);
    printTable(
      ['gun', ...COLUMNS, ''],
      rows
        .sort((a, b) => b.result.bossDps - a.result.bossDps)
        .map(({ gun, result }) => {
          const ratio = result.bossDps / middle;
          const notes = [
            ...(ratio > GUN_RANGE[1] ? ['HIGH'] : ratio < GUN_RANGE[0] ? ['LOW'] : []),
            ...(result.popped > MAX_POPPED ? ['POPS SQUADS'] : []),
          ];
          return [gun, ...cells(result, middle), notes.join(', ')];
        })
    );
  }
}

interface HuntOutcome {
  sample: { build: LabBuild; result: LabResult }[];
  finalists: LabBuild[];
}

async function runHuntSearch(tier: LabTier): Promise<HuntOutcome> {
  const rng = createSeededRng(huntSeed + tier.act);
  const random = Array.from({ length: huntSize }, () => randomBuild(tier, rng, forced, element));
  const flown = new Map<string, { build: LabBuild; result: LabResult }>();
  const flyNew = async (builds: LabBuild[]) => {
    const fresh = [...new Map(builds.map((b) => [b.join(' '), b])).entries()].filter(([key]) => !flown.has(key));
    if (fresh.length === 0) return;
    const results = await fly(tier, fresh.map(([, build]) => build), element ? HUNT_SEEDS.slice(0, 2) : HUNT_SEEDS, element ? [] : HUNT_SEEDS.slice(0, 1));
    fresh.forEach(([key, build], i) => flown.set(key, { build, result: results[i] }));
  };
  const strongest = () => [...flown.values()].sort((a, b) => b.result.bossDps - a.result.bossDps);
  const quickest = () => [...flown.values()].sort((a, b) => a.result.catLife - b.result.catLife);

  await flyNew(random);
  const sample = [...flown.values()];
  const known = [
    ...Object.values(THEMED_BUILDS[tier.id]),
    ...Object.values(STANDOUT_BUILDS[tier.id]),
    ...Object.values(REGRESSION_BUILDS[tier.id]),
    ...gunSweep(tier).map((s) => s.build),
  ];
  const seeds = known.map((build) => withForced(build, forced, rng)).filter((build) => build !== null);
  await flyNew(element ? seeds.filter((build) => isElementBuild(build, element)) : seeds);
  for (let round = 0; round < HUNT_ROUNDS; round += 1) {
    const parents = element
      ? strongest().slice(0, PARENTS)
      : [...strongest().slice(0, PARENTS / 2), ...quickest().slice(0, PARENTS / 2)];
    await flyNew(parents.flatMap((p) => Array.from({ length: CHILDREN }, () => mutateBuild(p.build, rng, forced, element))));
  }

  // The best builds are close relatives, so each set of guns and triggers is shown once.
  const core = (build: LabBuild) =>
    build
      .map((id) => id.replace('+', '') as ModuleArchetypeId)
      .filter((id) => ['projectile', 'trigger'].includes(MODULE_BLUEPRINTS[id].kind))
      .join(' ');
  const cores = new Set<string>();
  const finalists: LabBuild[] = [];
  for (const { build } of strongest()) {
    if (cores.has(core(build))) continue;
    cores.add(core(build));
    finalists.push(build);
    if (finalists.length === 8) break;
  }
  return { sample, finalists };
}

async function hunt(tier: LabTier, reference: LabResult): Promise<void> {
  const { sample, finalists } = await runHuntSearch(tier);

  const ratios = sample.map((s) => s.result.bossDps / reference.bossDps).sort((a, b) => a - b);
  const at = (share: number) => times(ratios[Math.min(ratios.length - 1, Math.floor(share * ratios.length))]);
  console.log(
    `\nRandom builds against the reference: lowest tenth ${at(0.1)}, middle ${at(0.5)}, best tenth ${at(0.9)}, best ${at(1)}`
  );
  console.log(
    `Pop most squads: ${percent(sample.filter((s) => s.result.popped > MAX_POPPED).length / sample.length)} of them`
  );

  const again = await fly(tier, finalists);
  console.log('\nStrongest builds found, flown again on new maps (ratio: to the reference)');
  printTable(
    ['build', ...COLUMNS, ''],
    finalists
      .map((build, i) => ({ build, result: again[i] }))
      .sort((a, b) => b.result.bossDps - a.result.bossDps)
      .map(({ build, result }) => [describeBuild(build), ...cells(result, reference.bossDps), verdict(result, reference)])
  );

  const lifts = (Object.keys(MODULE_BLUEPRINTS) as ModuleArchetypeId[])
    .map((id) => {
      const holds = (build: LabBuild) => build.some((m) => m.replace('+', '') === id);
      const dps = (has: boolean) => sample.filter((s) => holds(s.build) === has).map((s) => s.result.bossDps);
      return { id, count: dps(true).length, lift: median(dps(true)) / median(dps(false)) };
    })
    .filter((l) => l.count >= 10)
    .sort((a, b) => b.lift - a.lift);
  const list = (xs: typeof lifts) => xs.map((l) => `${l.id} ${l.lift.toFixed(2)}`).join(', ');
  console.log('\nMiddle boss DPS of random builds with a module, against those without it');
  console.log(`  most:  ${list(lifts.slice(0, 6))}`);
  console.log(`  least: ${list(lifts.slice(-6).reverse())}`);
}

async function runSweep(kind: 'retrofits' | 'relics'): Promise<void> {
  const items: readonly string[] = kind === 'retrofits' ? ALL_RETROFIT_IDS : (Object.keys(RELIC_CATALOG) as RelicId[]);
  const squadSeeds = kind === 'retrofits' ? REPORT_SEEDS.slice(0, 2) : REPORT_SEEDS.slice(0, 1);

  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    console.log(`\n=== ${kind} sweep — ${id}: Act ${tier.act}, ${tier.slots} slots, Ascension ${ascension}${tierHeaderNote()} ===`);

    const targets: { name: string; build: LabBuild }[] = [
      { name: 'reference', build: tier.reference },
      ...Object.entries(THEMED_BUILDS[id]).map(([name, build]) => ({ name, build })),
      ...Object.entries(STANDOUT_BUILDS[id]).map(([name, build]) => ({ name: `${name} standout`, build })),
      ...Object.entries(RETROFIT_BUILDS[id]).map(([name, build]) => ({ name, build })),
      ...Object.entries(REGRESSION_BUILDS[id]).map(([name, build]) => ({ name, build })),
    ];
    if (huntSize > 0) {
      const { finalists } = await runHuntSearch(tier);
      finalists.forEach((build, idx) => targets.push({ name: `hunt #${idx + 1} (${describeBuild(build)})`, build }));
    }

    const baseResults = await fly(
      tier,
      targets.map((t) => t.build),
      REPORT_SEEDS,
      squadSeeds,
      { applyToReference: true }
    );
    const refBaseDps = baseResults[0].bossDps;

    const jobs: LabJob[] = [];
    /** Which item and target each job belongs to. */
    const owners: number[] = [];
    for (const item of items) {
      for (const [target, { build }] of targets.entries()) {
        // A player fits a slot-based retrofit where it helps most, so every chamber is flown.
        const barrel = toBarrel(build, { slotCount: tier.slots });
        const chambers =
          kind === 'retrofits' && AIRFRAME_RETROFITS[item as RetrofitId].slotBased && !(item in retrofitSlots)
            ? barrel.slots.flatMap((_, i) => (canFitRetrofitAt(item as RetrofitId, barrel, i) ? [i] : []))
            : [null];
        for (const chamber of chambers) {
        owners.push(target + items.indexOf(item) * targets.length);
        jobs.push({
          build,
          act: tier.act,
          ascension,
          bossSeeds: REPORT_SEEDS,
          squadSeeds,
          patch,
          retrofits: kind === 'retrofits' ? [...new Set([...retrofits, item as RetrofitId])] : retrofits,
          relics: kind === 'relics' ? [...new Set([...relics, item as RelicId])] : relics,
          reserve: reserve.length > 0 ? reserve : sweepReserve([item as RetrofitId]),
          retrofitSlots: chamber === null ? retrofitSlots : { ...retrofitSlots, [item]: chamber },
          squadHull,
          squadWard,
        });
        }
      }
    }
    const allResults: LabResult[] = [];
    (await runJobs<LabJob, LabResult>('labWorker.ts', jobs)).forEach((result, i) => {
      const best = allResults[owners[i]];
      if (!best || result.bossDps > best.bossDps) allResults[owners[i]] = result;
    });

    const rows = items.map((item, itemIdx) => {
      const slice = allResults.slice(itemIdx * targets.length, (itemIdx + 1) * targets.length);
      const gains = slice.map((res, i) => res.bossDps / Math.max(1, baseResults[i].bossDps));
      const refGain = gains[0];
      const medGain = median(gains);
      const minGain = Math.min(...gains);
      let maxGain = -Infinity;
      let bestGainIdx = 0;
      let peakRatio = 0;
      let peakIdx = 0;
      for (let i = 0; i < gains.length; i += 1) {
        if (gains[i] > maxGain) {
          maxGain = gains[i];
          bestGainIdx = i;
        }
        const ratio = slice[i].bossDps / refBaseDps;
        if (ratio > peakRatio) {
          peakRatio = ratio;
          peakIdx = i;
        }
      }
      const baseHull = baseResults.reduce((sum, r) => sum + r.hullLost, 0) / baseResults.length;
      const itemHull = slice.reduce((sum, r) => sum + r.hullLost, 0) / slice.length;
      const hullDelta = Math.round(itemHull - baseHull);
      const notes: string[] = [];
      if (peakRatio > MAX_AUGMENTED_RATIO) notes.push(`>6x (${times(peakRatio)}: ${targets[peakIdx].name})`);
      if (maxGain > 1.8) notes.push('HIGH GAIN');
      const bestLabel = targets[bestGainIdx].name.length > 36
        ? `${targets[bestGainIdx].name.slice(0, 35)}…`
        : targets[bestGainIdx].name;
      return {
        maxGain,
        cells: [
          item,
          gainText(refGain),
          gainText(medGain),
          gainText(minGain),
          gainText(maxGain),
          bestLabel,
          times(peakRatio),
          hullDelta === 0 ? '0' : `${hullDelta > 0 ? '+' : ''}${hullDelta}`,
          notes.join(', '),
        ],
      };
    });

    rows.sort((a, b) => b.maxGain - a.maxGain);
    printTable(
      [kind === 'retrofits' ? 'retrofit' : 'relic', 'ref', 'median', 'min', 'max', 'biggest gain on', 'peak', 'hull Δ', ''],
      rows.map((r) => r.cells)
    );
  }
}

/** How many pairs are flown again on every report map. */
const PAIR_FINALISTS = 40;

/** Every two retrofits a run can own together, on every known build that both do something for. */
async function runPairSweep(): Promise<void> {
  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    console.log(`\n=== retrofit pairs — ${id}: Act ${tier.act}, ${tier.slots} slots, Ascension ${ascension}${tierHeaderNote()} ===`);
    const builds = flag('--build') ? [parseBuild(flag('--build')!)] : [
      tier.reference,
      ...Object.values(THEMED_BUILDS[id]),
      ...Object.values(RETROFIT_BUILDS[id]),
      ...Object.values(REGRESSION_BUILDS[id]),
      ...(huntSize > 0 ? (await runHuntSearch(tier)).finalists : []),
    ];
    const job = (build: LabBuild, ids: RetrofitId[], slots: Record<string, number>): LabJob => ({
      build,
      act: tier.act,
      ascension,
      bossSeeds: REPORT_SEEDS.slice(0, 1),
      squadSeeds: [],
      patch,
      retrofits: ids,
      relics,
      reserve: reserve.length > 0 ? reserve : sweepReserve(ids),
      retrofitSlots: slots,
      squadHull,
      squadWard,
    });
    /** One job for each way to place the slot-based ones. */
    const placements = (build: LabBuild, ids: RetrofitId[]): LabJob[] => {
      const barrel = toBarrel(build, { slotCount: tier.slots, reserve: reserve.length > 0 ? reserve : sweepReserve(ids) });
      if (!ids.every((r) => isRetrofitEligible(r, ids.filter((other) => other !== r), barrel))) return [];
      let ways: Record<string, number>[] = [{}];
      for (const r of ids) {
        if (!AIRFRAME_RETROFITS[r].slotBased) continue;
        ways = ways.flatMap((way) =>
          barrel.slots.flatMap((_, i) => (canFitRetrofitAt(r, barrel, i) ? [{ ...way, [r]: i }] : []))
        );
      }
      return ways.map((way) => job(build, ids, way));
    };

    const pairs = ALL_RETROFIT_IDS.flatMap((a, i) => ALL_RETROFIT_IDS.slice(i + 1).map((b) => [a, b]));
    const jobs = pairs.flatMap((pair) => builds.flatMap((build) => placements(build, pair)));
    const screened = await runJobs<LabJob, LabResult>('labWorker.ts', jobs);
    const bestOfPair = new Map<string, { job: LabJob; dps: number }>();
    jobs.forEach((j, i) => {
      const key = j.retrofits!.join(' + ');
      if (screened[i].bossDps > (bestOfPair.get(key)?.dps ?? 0)) bestOfPair.set(key, { job: j, dps: screened[i].bossDps });
    });
    const finalists = [...bestOfPair.values()].sort((a, b) => b.dps - a.dps).slice(0, PAIR_FINALISTS);

    // Each finalist flies with both, with either one alone, and bare, on the same maps.
    const flights = finalists.flatMap(({ job: j }) =>
      [j.retrofits!, [j.retrofits![0]], [j.retrofits![1]], []].map((ids) => ({ ...j, retrofits: ids, bossSeeds: REPORT_SEEDS }))
    );
    const [[reference], flown] = [
      await fly(tier, [tier.reference], REPORT_SEEDS, []),
      await runJobs<LabJob, LabResult>('labWorker.ts', flights),
    ];
    const ratio = (i: number) => flown[i].bossDps / reference.bossDps;
    console.log(`${jobs.length} barrels with ${bestOfPair.size} pairs on one map; the ${finalists.length} strongest pairs on ${REPORT_SEEDS.length}:`);
    printTable(
      ['pair', 'both', 'first', 'second', 'bare', 'chambers', 'build', ''],
      finalists
        .map(({ job: j }, i) => ({ j, at: i * 4 }))
        .sort((a, b) => ratio(b.at) - ratio(a.at))
        .map(({ j, at }) => [
          j.retrofits!.join(' + '),
          ...[0, 1, 2, 3].map((n) => times(ratio(at + n))),
          Object.entries(j.retrofitSlots ?? {}).map(([r, slot]) => `${r}=${slot}`).join(' '),
          j.build.join(' '),
          ratio(at) > MAX_AUGMENTED_RATIO ? 'TOO STRONG' : '',
        ])
    );
  }
}

async function runBestSlot(moduleArg: string): Promise<void> {
  let parsed: LabBuild;
  try {
    parsed = parseBuild(moduleArg);
  } catch (error) {
    fail((error as Error).message);
  }
  if (parsed.length !== 1) fail('--best-slot takes a single module id (e.g. heavy_brass or counterweight).');
  const moduleEntry = parsed[0];
  const baseModuleId = moduleEntry.replace(/\+$/, '') as ModuleArchetypeId;
  const barrelOpts = { retrofits, reserve, retrofitSlots };

  console.log(
    `Best-slot test for ${describeBuild([moduleEntry])} (${moduleEntry}): ${BEST_SLOT_BARRELS} drafted barrels per tier.`
  );
  console.log(
    `Pass: no fixed rule finds the best slot in >${percent(BEST_SLOT_MAX_RULE_RATE)} of barrels, and best beats middle by >=${Math.round((BEST_SLOT_MIN_MID_GAIN - 1) * 100)}%.`
  );

  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    const rng = createSeededRng(9001 + tier.act);
    interface BarrelCase {
      ranked: ReturnType<typeof rankModulePositions>;
      rulePositions: Record<FixedSlotRule, number | null>;
      positionsToFly: number[];
    }
    const cases: BarrelCase[] = [];
    const jobs: LabJob[] = [];
    const jobIndex: { caseIdx: number; pos: number }[] = [];

    for (let i = 0; i < BEST_SLOT_BARRELS; i += 1) {
      const baseBuild = draftBarrelForBestSlot(tier, baseModuleId, rng, relics);
      const ranked = rankModulePositions(baseBuild, moduleEntry, barrelOpts, relics);
      if (ranked.length < 2) continue;
      const rulePositions = getFixedRulePositions(baseBuild, barrelOpts, relics);
      const positionsToFly = pickPositionsToFly(ranked, rulePositions);
      const caseIdx = cases.length;
      cases.push({ ranked, rulePositions, positionsToFly });
      const byPos = new Map(ranked.map((r) => [r.pos, r.build]));
      for (const pos of positionsToFly) {
        jobs.push({
          build: byPos.get(pos)!,
          act: tier.act,
          ascension,
          bossSeeds: HUNT_SEEDS,
          squadSeeds: [],
          patch,
          retrofits,
          relics,
          reserve,
          retrofitSlots,
          squadHull,
          squadWard,
        });
        jobIndex.push({ caseIdx, pos });
      }
    }

    console.log(`\n=== best-slot — ${id}: Act ${tier.act}, ${tier.slots} slots (${cases.length}/${BEST_SLOT_BARRELS} barrels with >=2 legal slots) ===`);
    if (cases.length === 0) {
      console.log('No drafted barrels had at least 2 legal positions for this module.');
      continue;
    }

    const results = await runJobs<LabJob, LabResult>('labWorker.ts', jobs);
    const flownByCase = cases.map(() => new Map<number, number>());
    results.forEach((res, idx) => {
      const { caseIdx, pos } = jobIndex[idx];
      flownByCase[caseIdx].set(pos, res.bossDps);
    });

    const midGains: number[] = [];
    const worstGains: number[] = [];
    const ruleHits: Record<FixedSlotRule, number> = {
      'first slot': 0,
      'last slot': 0,
      'first gap': 0,
      'last gap': 0,
      'before strongest gun': 0,
      'before last gun': 0,
    };

    for (let i = 0; i < cases.length; i += 1) {
      const { ranked, rulePositions } = cases[i];
      const dpsByPos = flownByCase[i];
      const bestDps = Math.max(...dpsByPos.values());
      const midPos = ranked[Math.floor(ranked.length / 2)].pos;
      const worstPos = ranked[ranked.length - 1].pos;
      const midDps = dpsByPos.get(midPos) ?? bestDps;
      const worstDps = dpsByPos.get(worstPos) ?? bestDps;
      midGains.push(midDps > 0 ? bestDps / midDps : 1);
      worstGains.push(worstDps > 0 ? bestDps / worstDps : 1);

      for (const rule of FIXED_SLOT_RULES) {
        const pos = rulePositions[rule];
        if (pos === null) continue;
        const ruleDps = dpsByPos.get(pos);
        if (ruleDps !== undefined && ruleDps >= bestDps * BEST_SLOT_TIE_TOLERANCE) {
          ruleHits[rule] += 1;
        }
      }
    }

    const medMidGain = median(midGains);
    const medWorstGain = median(worstGains);
    const maxRuleRate = Math.max(...FIXED_SLOT_RULES.map((rule) => ruleHits[rule] / cases.length));
    const midPass = medMidGain >= BEST_SLOT_MIN_MID_GAIN;
    const rulePass = maxRuleRate <= BEST_SLOT_MAX_RULE_RATE;

    printTable(
      ['fixed rule', 'hits', 'rate', ''],
      FIXED_SLOT_RULES.map((rule) => {
        const rate = ruleHits[rule] / cases.length;
        return [rule, `${ruleHits[rule]}/${cases.length}`, percent(rate), rate > BEST_SLOT_MAX_RULE_RATE ? 'TOO HIGH' : ''];
      })
    );
    console.log(
      `Best vs middle: ${gainText(medMidGain)} (${midPass ? 'ok' : 'TOO SMALL'}), best vs worst: ${gainText(medWorstGain)}  =>  ${midPass && rulePass ? 'PASS' : 'FAIL (blanket buff)'}`
    );
  }
}

const typed = flag('--build');
if (bestSlotArg !== undefined) {
  await runBestSlot(bestSlotArg);
} else if (sweepMode !== undefined) {
  if (sweepMode === 'pairs') await runPairSweep();
  else await runSweep(sweepMode as 'retrofits' | 'relics');
} else if (typed !== undefined) {
  let build: LabBuild;
  try {
    build = parseBuild(typed);
  } catch (error) {
    fail((error as Error).message);
  }
  if (!isWired(build, { retrofits, reserve, retrofitSlots })) console.log('Some modules in this build do nothing.');
  console.log(describeBuild(build));
  const rows: string[][] = [];
  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    const [result, reference] = await fly(tier, [build, tier.reference]);
    rows.push([`Act ${tier.act}`, ...cells(result, reference.bossDps), verdict(result, reference, true)]);
  }
  printTable(['against the reference of', ...COLUMNS, ''], rows);
} else {
  const checkFlag = process.argv.includes('--check');
  const maxAllowedRatio = retrofits.length > 0 || relics.length > 0 ? 6.0 : 5.0;
  let checkFailed = false;
  console.log(`"popped" is the share of cats dead within ${POP_SEC}s of entering. Hull is refilled, bosses stay in phase 1.`);
  for (const id of tierIds) {
    const tier = LAB_TIERS[id];
    console.log(`\n=== ${id}: Act ${tier.act}, ${tier.slots} slots, Ascension ${ascension}${tierHeaderNote()} ===`);
    const themes = Object.entries(THEMED_BUILDS[id]);
    const regressions = Object.entries(REGRESSION_BUILDS[id]);
    const results = await fly(tier, [
      tier.reference,
      ...themes.map(([, b]) => b),
      ...regressions.map(([, b]) => b),
    ]);
    const reference = results[0];
    const themed = results.slice(1, 1 + themes.length);
    const regressionResults = results.slice(1 + themes.length);
    console.log(`Reference: ${describeBuild(tier.reference)}`);
    printTable(
      ['themed build', ...COLUMNS, ''],
      [
        ['reference', ...cells(reference, reference.bossDps), verdict(reference, reference)],
        ...themes.map(([name], i) => [name, ...cells(themed[i], reference.bossDps), verdict(themed[i], reference, true)]),
      ]
    );
    const standouts = Object.entries(STANDOUT_BUILDS[id]);
    const standoutResults = await fly(tier, standouts.map(([, b]) => b));
    console.log('\nThe standout build of each element (ratio: to the reference)');
    printTable(
      ['element', ...COLUMNS, ''],
      standouts.map(([name], i) => {
        const result = standoutResults[i];
        const isWeak = result.bossDps < reference.bossDps * MIN_STANDOUT_RATIO;
        return [name, ...cells(result, reference.bossDps), isWeak ? 'NO STANDOUT' : verdict(result, reference)];
      })
    );
    if (regressions.length > 0) {
      console.log('\nRegression builds (ratio: to the reference)');
      printTable(
        ['regression', ...COLUMNS, ''],
        regressions.map(([name], i) => {
          const ratio = reference.bossDps > 0 ? regressionResults[i].bossDps / reference.bossDps : 0;
          if (checkFlag && ratio > maxAllowedRatio) checkFailed = true;
          return [
            name,
            ...cells(regressionResults[i], reference.bossDps),
            verdict(regressionResults[i], reference),
          ];
        })
      );
    }
    if (!element) await reportGuns(tier);
    if (huntSize > 0) await hunt(tier, reference);
  }
  if (checkFlag && checkFailed) {
    console.error(`\n--check FAILED: at least one regression build exceeded ${maxAllowedRatio.toFixed(1)}x.`);
    process.exit(1);
  }
}
