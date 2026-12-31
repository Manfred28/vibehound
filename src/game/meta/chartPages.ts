/**
 * Buster's Chart: every permanent unlock, one page each (docs/META_RULES.md).
 *
 * The save only stores which pages are restored. Modules, relics, pilots, bosses and strength
 * are all worked out from that list, so a new page needs a row here and nothing else.
 */
import { getStarterPlane } from '../airframes/starterPlanes';
import { getBossRelic } from '../relics/relicCatalog';
import { ACT_BOSS_POOLS, type BossPools } from '../runMap/mapGenerator';
import type {
  BossKindId,
  MetaSaveState,
  ModuleArchetypeId,
  RelicId,
  StarterPlaneId,
} from '../types';

export type ChartPageId =
  | 'P02' | 'P03' | 'P04' | 'P08' | 'C10' | 'C5' | 'T1a' | 'T1b'
  | 'P07' | 'P20' | 'P09' | 'P30' | 'P31' | 'P34' | 'P36' | 'C1' | 'C2' | 'C7'
  | 'P13' | 'P21' | 'P17' | 'P32' | 'P33' | 'P35' | 'C9' | 'C11' | 'C4' | 'C3'
  | 'P22' | 'P24' | 'C6'
  | 'P27' | 'C8' | 'C12'
  | 'T2a' | 'T2b' | 'T3a' | 'T3b' | 'T4a' | 'T4b' | 'T5';

export type ChartSheetId = 1 | 2 | 3 | 4 | 5 | 6;

export type StrengthUpgradeId =
  | 'spare_plating'
  | 'second_look'
  | 'post_crew'
  | 'mail_float'
  | 'spare_plating_2'
  | 'bigger_mailbag'
  | 'third_look'
  | 'known_route'
  | 'safe_return';

interface Gate {
  /** Shown on the page while it is shut. Finishes the sentence "Opens when ...". */
  text: string;
  isMet: (meta: MetaSaveState) => boolean;
  /** Opens the page even while the rest of its sheet is torn. */
  ignoresSheet?: boolean;
}

export interface ChartPage {
  id: ChartPageId;
  sheet: ChartSheetId;
  title: string;
  /** Postmarks. Zero for pages that are flown for. */
  cost: number;
  /** Restored by clearing the flight log with the same id (`challenges/flightLogs.ts`). */
  flight?: true;
  modules?: readonly ModuleArchetypeId[];
  relics?: readonly RelicId[];
  pilot?: StarterPlaneId;
  wakes?: BossKindId;
  strength?: { id: StrengthUpgradeId; summary: string };
  /** What the page is for when it holds nothing to unlock. */
  gives?: string;
  gate?: Gate;
  /** Buster's pencil on the back of the page. */
  note?: string;
  /** Odile's ink margin note on pages she filed or kept. */
  odileNote?: string;
}

export interface ChartSheet {
  id: ChartSheetId;
  title: string;
  /** Buster's one line on a sheet that is still torn. */
  tornLine: string;
  opensWhen: string;
  isOpen: (meta: MetaSaveState) => boolean;
}

export const STARTING_MODULES: readonly ModuleArchetypeId[] = [
  'incendiary_flare',
  'thermal_overpressure',
  'rail_slug',
  'deadeye_lens',
  'on_crit_trigger',
  'flak_canister',
  'tri_fan',
  'pierce_choke',
  'brass_nova',
  'on_hit_trigger',
  'on_kill_trigger',
  'rivet_bolt',
  'homing_wasp',
  'twin_barrel',
  'heavy_brass',
  'rapid_breech',
  'homing_vane',
  'armor_shredder',
];

export const STARTING_RELICS: readonly RelicId[] = [
  'aerobatic_reserve',
  'gyro_stabilizer',
  'windshear_magnet',
  'afterburn_trail',
  'first_strike_primer',
  'brass_metronome',
  'split_manifold',
  'salvage_rivets',
  'brass_bulkhead',
  'gilded_plating',
  'field_canteen',
  'golden_compass',
  'lone_wolf',
];

const STARTING_BOSS_BY_ACT = {
  1: 'boss_zeppelin',
  2: 'boss_ignis',
  3: 'boss_nyx_void',
} as const satisfies Record<1 | 2 | 3, BossKindId>;

const STARTING_BOSSES: readonly BossKindId[] = Object.values(STARTING_BOSS_BY_ACT);

/** Runs without a win after which Odile opens some doors anyway. */
const RUNS_UNTIL_ESCORT = 4;
const RUNS_UNTIL_EARLY_PAGES = 7;

export const hasBeaten = (meta: MetaSaveState, boss: BossKindId): boolean =>
  (meta.bossKills[boss] ?? 0) > 0;
/** Every boss this save has beaten at least once. */
export const getBeatenBosses = (meta: MetaSaveState): BossKindId[] =>
  (Object.keys(meta.bossKills) as BossKindId[]).filter((boss) => hasBeaten(meta, boss));
export const isRestored = (meta: MetaSaveState, id: ChartPageId): boolean =>
  meta.restoredPages.includes(id);

const FIRST_WIN_OR_SEVEN_RUNS: Gate = {
  text: `you win a run, or after ${RUNS_UNTIL_EARLY_PAGES} runs`,
  isMet: (m) => m.totalWins > 0 || m.totalRuns >= RUNS_UNTIL_EARLY_PAGES,
  ignoresSheet: true,
};
const IGNIS_BEATEN: Gate = {
  text: 'Ignis von Vulcan is beaten',
  isMet: (m) => hasBeaten(m, 'boss_ignis'),
};
const PIPPA_FLIES: Gate = {
  text: 'Pippa has joined',
  isMet: (m) => isRestored(m, 'P31'),
  ignoresSheet: true,
};
const PURRDITION_BEATEN: Gate = {
  text: 'Purrdition is beaten',
  isMet: (m) => hasBeaten(m, 'boss_purrdition'),
  ignoresSheet: true,
};

export const CHART_SHEETS: readonly ChartSheet[] = [
  {
    id: 1,
    title: 'Cloudline',
    tornLine: 'Start here. Everyone does.',
    opensWhen: 'you have flown once',
    isOpen: (m) => m.totalRuns > 0,
  },
  {
    id: 2,
    title: 'Silk Shafts',
    tornLine: 'The way down is politer than you would think.',
    opensWhen: 'you win a run',
    isOpen: (m) => m.totalWins > 0,
  },
  {
    id: 3,
    title: 'Foundry and Sanctum',
    tornLine: 'Warm. Then warmer. Then somebody starts singing.',
    opensWhen: 'Lady Arachne or Rook Calloway is beaten',
    isOpen: (m) => hasBeaten(m, 'boss_arachne') || hasBeaten(m, 'boss_rook'),
  },
  {
    id: 4,
    title: 'The Deep',
    tornLine: 'Do not trust the stars here. They are lamps.',
    opensWhen: 'Arachne and Purrdition are beaten, and Rook or the Vault King',
    isOpen: (m) =>
      hasBeaten(m, 'boss_arachne') &&
      hasBeaten(m, 'boss_purrdition') &&
      (hasBeaten(m, 'boss_rook') || hasBeaten(m, 'boss_vault_king')),
  },
  {
    id: 5,
    title: 'The Crown',
    tornLine: 'Down is up. I checked twice.',
    opensWhen: 'Charybdis is beaten',
    isOpen: (m) => hasBeaten(m, 'boss_maw_leviathan'),
  },
  {
    id: 6,
    title: 'Crew Ledger',
    tornLine: 'Accounts. Odile keeps the pencil.',
    opensWhen: 'you have won at Altitude 1',
    isOpen: (m) => m.highestAscensionCleared >= 1,
  },
];

/** `C` pages belong to challenges. Those without `flight` are sold until their log is built. */
const wonAt = (rank: number): Gate => ({
  text: `you have won at Altitude ${rank}`,
  isMet: (m) => m.highestAscensionCleared >= rank,
});

export const CHART_PAGES: readonly ChartPage[] = [
  // Sheet 1: Cloudline
  {
    id: 'P02',
    sheet: 1,
    title: 'Timed Fuses',
    cost: 5,
    modules: ['on_expire_trigger', 'clockwork_mine', 'in_flight_trigger', 'big_mine'],
    note: 'Light it, leave it, be somewhere else when it goes. Works for fuses. Poor plan for family.',
  },
  {
    id: 'P03',
    sheet: 1,
    title: 'Rainy-Day Tin',
    cost: 5,
    relics: ['emergency_chute', 'scavengers_habit'],
    note: 'One spare chute, one tin of biscuits, one clean collar. Used the biscuits. Saving the collar.',
  },
  {
    id: 'P04',
    sheet: 1,
    title: 'Paper Storm',
    cost: 5,
    modules: ['chaff_canister'],
    relics: ['barons_signet'],
    note: 'Old mail makes fine chaff. Kept the love letters. You never know.',
  },
  {
    id: 'P08',
    sheet: 1,
    title: 'Escort Papers',
    cost: 10,
    pilot: 'broadhead',
    gate: {
      text: `you win a run, or after ${RUNS_UNTIL_ESCORT} runs`,
      isMet: (m) => m.totalWins > 0 || m.totalRuns >= RUNS_UNTIL_ESCORT,
    },
    odileNote: 'Kept his papers in my desk for six years. Knew he would walk back through the door.',
  },
  {
    id: 'C10',
    sheet: 1,
    title: 'The Sorting Room',
    cost: 0,
    flight: true,
    relics: ['palindrome_feed'],
    gate: { text: 'you have flown twice', isMet: (m) => m.totalRuns >= 2 },
  },
  {
    id: 'C5',
    sheet: 1,
    title: 'Escort Duty',
    cost: 0,
    flight: true,
    relics: ['rivet_patch_kit', 'ace_mechanic'],
    gate: { text: 'Sgt. Bruiser has joined', isMet: (m) => isRestored(m, 'P08') },
  },
  {
    id: 'T1a',
    sheet: 1,
    title: 'Spare Plating',
    cost: 7,
    strength: { id: 'spare_plating', summary: '+5 max Hull on every run.' },
    gate: IGNIS_BEATEN,
    odileNote: 'Bought the plate off the yard before the Baron could tax it.',
  },
  {
    id: 'T1b',
    sheet: 1,
    title: 'Second Look',
    cost: 7,
    strength: { id: 'second_look', summary: 'Once per run, swap a crate of modules for a new one.' },
    gate: IGNIS_BEATEN,
    odileNote: 'Always look in the second crate before you sign.',
  },
  // Sheet 2: Silk Shafts
  {
    id: 'P07',
    sheet: 2,
    title: "The Weaver's Door",
    cost: 9,
    relics: ['shrapnel_fuse'],
    wakes: 'boss_arachne',
    note: 'Knock first. Wipe your boots. Do NOT compliment the curtains, she will give you some.',
  },
  {
    id: 'P20',
    sheet: 2,
    title: 'Table Stakes',
    cost: 10,
    relics: ['warrant_hunter'],
    wakes: 'boss_rook',
    note: 'The Calloway boy bluffs at cards and is honest about everything else. Would trust him with my plane. Not my wallet.',
  },
  {
    id: 'P09',
    sheet: 2,
    title: 'Snares',
    cost: 12,
    modules: ['gravity_vortex', 'siren_torpedo', 'orbit_gimbal'],
    gate: FIRST_WIN_OR_SEVEN_RUNS,
    note: 'Everything loose falls toward the middle down here. Lost a sandwich that way. Watched it go for an hour.',
  },
  {
    id: 'P30',
    sheet: 2,
    title: 'Off the Walls',
    cost: 10,
    modules: ['sawtooth_disc', 'ricochet_fins', 'boomerang_vane'],
    gate: FIRST_WIN_OR_SEVEN_RUNS,
    note: 'Missed the target, hit the cliff, hit the target. Wrote it down as skill.',
  },
  {
    id: 'P31',
    sheet: 2,
    title: 'Fast Post',
    cost: 13,
    pilot: 'swift',
    modules: ['arc_spark', 'ball_lightning', 'voltaic_choke'],
    gate: { text: 'Lady Arachne is beaten', isMet: (m) => hasBeaten(m, 'boss_arachne') },
    odileNote: 'Three blown fuses on her first morning. Still delivered the Ridge bag an hour early.',
  },
  {
    id: 'P34',
    sheet: 2,
    title: 'Pipework',
    cost: 10,
    modules: ['counterweight', 'y_pipe', 'hand_me_down', 'funnel', 'crossfeed', 'chain_letter', 'alternator'],
    gate: FIRST_WIN_OR_SEVEN_RUNS,
    note: 'A brass elbow between two breeches changes what both of them think they are doing.',
  },
  {
    id: 'P36',
    sheet: 2,
    title: 'Eight-Day Clock',
    cost: 13,
    pilot: 'dachshund',
    gate: {
      text: 'Timed Fuses and Snares are restored',
      isMet: (m) => isRestored(m, 'P02') && isRestored(m, 'P09'),
      ignoresSheet: true,
    },
    odileNote: 'She rang the bell at nine exactly. I looked at the clock, and she shook her head at it.',
  },
  {
    id: 'C1',
    sheet: 2,
    title: 'Return to Sender',
    cost: 0,
    flight: true,
    modules: ['on_bounce_trigger'],
    gate: { text: 'Off the Walls is restored', isMet: (m) => isRestored(m, 'P30'), ignoresSheet: true },
  },
  {
    id: 'C2',
    sheet: 2,
    title: 'Express Delivery',
    cost: 0,
    flight: true,
    relics: ['static_siphon'],
    gate: PIPPA_FLIES,
  },
  {
    id: 'C7',
    sheet: 2,
    title: "Calloway's Ante",
    cost: 0,
    flight: true,
    relics: ['marked_card'],
    gate: { text: 'Rook has told his story', isMet: (m) => m.playedBeats.includes('S5') },
  },
  // Sheet 3: Foundry and Sanctum
  {
    id: 'P13',
    sheet: 3,
    title: 'The Heavy Crown',
    cost: 14,
    modules: ['napalm_canister'],
    relics: ['deadeye_hover'],
    wakes: 'boss_purrdition',
    note: 'His crown hums when he sulks. Did not know how to raise the subject.',
  },
  {
    id: 'P21',
    sheet: 3,
    title: 'The Audit',
    cost: 16,
    relics: ['volatile_primer'],
    wakes: 'boss_vault_king',
    note: "Do not park in the Treasury's shadow. They charged me for the shadow.",
  },
  {
    id: 'P17',
    sheet: 3,
    title: 'Live Wire',
    cost: 13,
    relics: ['conductive_coupling', 'thermal_shock'],
    gate: PIPPA_FLIES,
    odileNote: 'Buster drew this circuit on a tea napkin. Pippa refuses to give the napkin back.',
  },
  {
    id: 'P32',
    sheet: 3,
    title: 'First Frost',
    cost: 12,
    modules: ['hoarfrost_needle', 'cryo_spire', 'glacial_pincer', 'cryo_choke', 'on_shatter_trigger'],
    gate: PURRDITION_BEATEN,
    note: 'Ice on the wires, ice on the wings, ice in the tea. Kept the ice. Lost the tea.',
  },
  {
    id: 'P33',
    sheet: 3,
    title: 'House Call',
    cost: 13,
    pilot: 'moth',
    modules: ['vitriol_ampoule', 'blight_wasp', 'alkahest_catalyst'],
    gate: PURRDITION_BEATEN,
    odileNote: 'Polite man. Terrible for my desk varnish.',
  },
  {
    id: 'P35',
    sheet: 3,
    title: 'The Hive',
    cost: 12,
    modules: ['queen_wasp', 'slow_burn', 'copy_press', 'open_circuit'],
    gate: PURRDITION_BEATEN,
    note: 'Never swat the big one. Feed her, and she clears the deck for you.',
  },
  {
    id: 'C9',
    sheet: 3,
    title: 'Engine Trouble',
    cost: 0,
    flight: true,
    relics: ['slipstream_spark', 'spring_loaded_breech'],
    gate: PIPPA_FLIES,
  },
  {
    id: 'C11',
    sheet: 3,
    title: 'Keeping Time',
    cost: 0,
    flight: true,
    modules: ['burst_clock'],
    gate: PURRDITION_BEATEN,
  },
  {
    id: 'C4',
    sheet: 3,
    title: 'Cold Front',
    cost: 0,
    flight: true,
    relics: ['cryo_prism'],
    gate: { text: 'First Frost is restored', isMet: (m) => isRestored(m, 'P32'), ignoresSheet: true },
  },
  {
    id: 'C3',
    sheet: 3,
    title: 'Bad Chemistry',
    cost: 0,
    flight: true,
    relics: ['acid_reservoir'],
    gate: { text: 'Dr. Mottle has joined', isMet: (m) => isRestored(m, 'P33'), ignoresSheet: true },
  },
  // Sheet 4: The Deep
  {
    id: 'P22',
    sheet: 4,
    title: 'The Hum',
    cost: 18,
    modules: ['prism_beam', 'ring_volley'],
    odileNote: 'Hold the torn edges together and you can almost feel the paper buzz.',
  },
  {
    id: 'P24',
    sheet: 4,
    title: 'The Throat',
    cost: 24,
    wakes: 'boss_maw_leviathan',
    gate: { text: 'The Hum has been heard', isMet: (m) => m.playedBeats.includes('S7') },
    note: 'N. checked the anchor chains ahead of me. Left a lamp lit so I would not clip the jaw.',
  },
  {
    id: 'C6',
    sheet: 4,
    title: 'Empty Chamber',
    cost: 0,
    flight: true,
    relics: ['hairpin_capacitor'],
    gate: {
      text: 'the Vault King is beaten',
      isMet: (m) => hasBeaten(m, 'boss_vault_king'),
      ignoresSheet: true,
    },
  },
  // Sheet 5: The Crown
  {
    id: 'P27',
    sheet: 5,
    title: 'The Highest Bell',
    cost: 25,
    wakes: 'boss_solarius_light',
    note: 'N. swore down turned into up past the trench. She was right. Do not tell her.',
  },
  {
    id: 'C8',
    sheet: 5,
    title: "Buster's Last Flight",
    cost: 0,
    flight: true,
    gives: 'The last page of the chart, and the way down.',
    gate: { text: 'you know what the compass is', isMet: (m) => m.playedBeats.includes('S9') },
  },
  {
    id: 'C12',
    sheet: 5,
    title: 'The Long Watch',
    cost: 0,
    flight: true,
    gives: 'Your name on the watch, over the desk.',
    gate: { text: 'Buster is home', isMet: (m) => m.playedBeats.includes('S11') },
  },
  // Sheet 6: Crew Ledger. Strength, one tier for each Ascension rank won.
  {
    id: 'T2a',
    sheet: 6,
    title: 'Post Crew',
    cost: 18,
    strength: { id: 'post_crew', summary: 'Repair 5% more Hull after the bosses of Act 1 and 2.' },
    odileNote: 'Good hands on the spanners between acts. Paid in tea and ginger snaps.',
  },
  {
    id: 'T2b',
    sheet: 6,
    title: 'Mail Float',
    cost: 14,
    strength: { id: 'mail_float', summary: 'Start every run with 25 more Scrip.' },
    odileNote: 'Petty cash. Bring back receipts.',
  },
  {
    id: 'T3a',
    sheet: 6,
    title: 'More Plating',
    cost: 22,
    strength: { id: 'spare_plating_2', summary: '+5 max Hull on every run.' },
    gate: wonAt(2),
    odileNote: 'Two layers on the nose now. Worth the weight.',
  },
  {
    id: 'T3b',
    sheet: 6,
    title: 'Bigger Mailbag',
    cost: 22,
    strength: { id: 'bigger_mailbag', summary: 'One more Wing Reserve pouch.' },
    gate: wonAt(2),
    odileNote: 'Sewed one more pouch under the left wing.',
  },
  {
    id: 'T4a',
    sheet: 6,
    title: 'Third Look',
    cost: 26,
    strength: { id: 'third_look', summary: 'Swap a crate of modules once more per run.' },
    gate: wonAt(3),
    odileNote: 'Measure thrice, bolt once.',
  },
  {
    id: 'T4b',
    sheet: 6,
    title: 'Known Route',
    cost: 26,
    strength: { id: 'known_route', summary: 'Before a run, choose the boss of one act.' },
    gate: {
      text: 'you have won at Altitude 3 and some act has two bosses',
      isMet: (m) => m.highestAscensionCleared >= 3 && getRouteChoices(m).length > 0,
    },
    odileNote: 'A straight chart saves fuel and nerves.',
  },
  {
    id: 'T5',
    sheet: 6,
    title: 'Safe Return',
    cost: 34,
    strength: { id: 'safe_return', summary: 'Once per run, a killing blow leaves you with 10 Hull.' },
    gate: wonAt(4),
    odileNote: 'Because I am not writing another letter to a next of kin.',
  },
];

const PAGE_BY_ID = new Map(CHART_PAGES.map((p) => [p.id as string, p]));

export function getChartPage(id: string): ChartPage | undefined {
  return PAGE_BY_ID.get(id);
}

function restoredPages(meta: MetaSaveState): ChartPage[] {
  return CHART_PAGES.filter((p) => isRestored(meta, p.id));
}

export type ChartPageState = 'restored' | 'open' | 'sealed' | 'torn';

export interface ChartPageStatus {
  state: ChartPageState;
  affordable: boolean;
  /** Why the page cannot be bought yet, in words for the player. */
  reason?: string;
}

/** The woken boss nobody has beaten yet. There is never more than one. */
export function getNewcomer(meta: MetaSaveState): BossKindId | null {
  return (
    restoredPages(meta).find((p) => p.wakes && !hasBeaten(meta, p.wakes))?.wakes ?? null
  );
}

/**
 * Two talks with Nyx matter too much to miss: after S7 and again after S8 she holds Act 3
 * until she has been met, even when a newcomer is waiting there.
 */
export function getNyxTalk(meta: MetaSaveState): 'nyx_S7' | 'nyx_S8' | null {
  const has = (beat: string) => meta.playedBeats.includes(beat);
  if (has('S11')) return null;
  if (has('S8')) return has('nyx_S8') ? null : 'nyx_S8';
  return has('S7') && !has('nyx_S7') ? 'nyx_S7' : null;
}

export function getPageStatus(page: ChartPage, meta: MetaSaveState): ChartPageStatus {
  if (isRestored(meta, page.id)) return { state: 'restored', affordable: false };
  const sheet = CHART_SHEETS[page.sheet - 1];
  const gateMet = page.gate?.isMet(meta) ?? true;
  const sheetOk = sheet.isOpen(meta) || (page.gate?.ignoresSheet === true && gateMet);
  if (!sheetOk) return { state: 'torn', affordable: false };
  if (!gateMet) {
    return { state: 'sealed', affordable: false, reason: `Opens when ${page.gate?.text}.` };
  }
  if (page.wakes && getNewcomer(meta)) {
    return { state: 'sealed', affordable: false, reason: 'One fire at a time. – O.F.' };
  }
  if (page.flight) return { state: 'open', affordable: false };
  const missing = page.cost - meta.postmarks;
  return {
    state: 'open',
    affordable: missing <= 0,
    reason: missing > 0 ? `${missing} more ${missing === 1 ? 'Postmark' : 'Postmarks'} needed.` : undefined,
  };
}

/** Tabs at the Post: the five sheets and the ledger hold what is bought, flight logs have their own. */
export type ChartTab = ChartSheetId | 'logs';

export const getPageTab = (page: ChartPage): ChartTab => (page.flight ? 'logs' : page.sheet);

/** Open pages the player has not looked at yet. */
export function getNewPages(meta: MetaSaveState): ChartPage[] {
  return CHART_PAGES.filter(
    (p) => !meta.seenPages.includes(p.id) && getPageStatus(p, meta).state === 'open'
  );
}

/** True when every page belonging to this tab has been restored. */
export function isTabComplete(tab: ChartTab, meta: MetaSaveState): boolean {
  const pages = CHART_PAGES.filter((p) => getPageTab(p) === tab);
  return pages.length > 0 && pages.every((p) => getPageStatus(p, meta).state === 'restored');
}

/**
 * Where the chart opens: on Odile's pick, but never on a tab the player has not turned to
 * themselves. New tabs are marked instead.
 */
export function getOpeningTab(meta: MetaSaveState): ChartTab {
  const pick = getChartPage(getSuggestion(meta).pageId ?? '');
  const tab = pick && getPageTab(pick);
  const known = CHART_PAGES.some((p) => getPageTab(p) === tab && meta.seenPages.includes(p.id));
  return tab && known ? tab : 1;
}

/** Buys a page. Returns the save unchanged when the page is shut or too dear. */
export function restorePage(meta: MetaSaveState, id: ChartPageId): MetaSaveState {
  const page = getChartPage(id);
  if (!page || !getPageStatus(page, meta).affordable) return meta;
  return {
    ...meta,
    postmarks: meta.postmarks - page.cost,
    restoredPages: [...meta.restoredPages, id],
  };
}

export function isPilotUnlocked(meta: MetaSaveState, planeId: StarterPlaneId): boolean {
  return planeId === 'terrier' || restoredPages(meta).some((p) => p.pilot === planeId);
}

export function getPilotPage(planeId: StarterPlaneId): ChartPage | undefined {
  return CHART_PAGES.find((p) => p.pilot === planeId);
}

export function getModulePool(meta: MetaSaveState, planeId: StarterPlaneId): ModuleArchetypeId[] {
  return [
    ...new Set([
      ...STARTING_MODULES,
      ...getStarterPlane(planeId).startingModules,
      ...restoredPages(meta).flatMap((p) => p.modules ?? []),
    ]),
  ];
}

/** Relics a run may be offered. Each boss beaten in an earlier run adds the one it is known for. */
export function getRelicPool(meta: MetaSaveState): RelicId[] {
  const beaten = Object.values(ACT_BOSS_POOLS)
    .flat()
    .filter((b) => hasBeaten(meta, b.kind));
  return [
    ...STARTING_RELICS,
    ...restoredPages(meta).flatMap((p) => p.relics ?? []),
    ...beaten.map((b) => getBossRelic(b.kind).id),
  ];
}

function getOpenBosses(meta: MetaSaveState, act: 1 | 2 | 3): BossKindId[] {
  const woken = restoredPages(meta).flatMap((p) => p.wakes ?? []);
  return ACT_BOSS_POOLS[act]
    .map((b) => b.kind)
    .filter((k) => STARTING_BOSSES.includes(k) || woken.includes(k));
}

/** Each act's bosses for the next run. An unbeaten newcomer has its act to itself. */
export function getBossPools(meta: MetaSaveState): Required<BossPools> {
  const route = hasStrength(meta, 'known_route') ? meta.knownRoute : null;
  const newcomer = getNewcomer(meta);
  const poolFor = (act: 1 | 2 | 3): BossKindId[] => {
    const open = getOpenBosses(meta, act);
    if (act === 3 && getNyxTalk(meta)) return ['boss_nyx_void'];
    if (newcomer && open.includes(newcomer)) return [newcomer];
    return route && open.includes(route) ? [route] : open;
  };
  return { 1: poolFor(1), 2: poolFor(2), 3: poolFor(3) };
}

/** Hull left on a boss the player keeps losing to. Full strength once it has been beaten. */
export function getBossHullMult(meta: MetaSaveState, boss: BossKindId, act: 1 | 2 | 3): number {
  if (hasBeaten(meta, boss)) return 1;
  const losses = meta.bossLosses[boss] ?? 0;
  const [first, second] = act === 3 ? [1, 2] : [2, 4];
  if (losses >= second) return 0.7;
  if (losses >= first) return 0.85;
  return 1;
}

export function hasStrength(meta: MetaSaveState, id: StrengthUpgradeId): boolean {
  return (
    !meta.disabledUpgrades.includes(id) && restoredPages(meta).some((p) => p.strength?.id === id)
  );
}

export const SPARE_PLATING_HULL = 5;

/** Everything bought and switched on, as the numbers a new run starts with. */
export function getRunStrength(meta: MetaSaveState) {
  const has = (id: StrengthUpgradeId) => hasStrength(meta, id);
  return {
    bonusHull: SPARE_PLATING_HULL * (Number(has('spare_plating')) + Number(has('spare_plating_2'))),
    bonusScrip: has('mail_float') ? 25 : 0,
    bonusReserve: has('bigger_mailbag') ? 1 : 0,
    rerollsLeft: Number(has('second_look')) + Number(has('third_look')),
    bossRecoveryBonus: has('post_crew') ? 0.05 : 0,
    safeReturnLeft: has('safe_return'),
  };
}

/** Bosses Known Route can ask for: only in acts where there is a choice. */
export function getRouteChoices(meta: MetaSaveState): BossKindId[] {
  return ([1, 2, 3] as const).flatMap((act) => {
    const open = getOpenBosses(meta, act);
    return open.length > 1 ? open : [];
  });
}

export function getBossName(kind: BossKindId): string {
  for (const act of [1, 2, 3] as const) {
    const entry = ACT_BOSS_POOLS[act].find((b) => b.kind === kind);
    if (entry) return entry.name;
  }
  return kind;
}

export function getBossAct(kind: BossKindId): 1 | 2 | 3 {
  return ([1, 2, 3] as const).find((act) => ACT_BOSS_POOLS[act].some((b) => b.kind === kind)) ?? 1;
}

/** Odile's one pinned suggestion, for players who do not want to weigh the whole chart. */
export function getSuggestion(meta: MetaSaveState): { text: string; pageId: ChartPageId | null } {
  const newcomer = getNewcomer(meta);
  if (newcomer) {
    if (getBossAct(newcomer) === 3 && getNyxTalk(meta)) {
      return { text: 'Nyx is waiting at the end of Act 3. Hear her out first.', pageId: null };
    }
    const rank = (meta.ascensionByPlane[meta.lastPlaneId] ?? 0) > 0 ? ' Fly at Altitude 0.' : '';
    return {
      text: `${getBossName(newcomer)} is waiting at the end of Act ${getBossAct(newcomer)}.${rank}`,
      pageId: null,
    };
  }
  const open = CHART_PAGES.filter((p) => getPageStatus(p, meta).state === 'open');
  const affordable = open.filter((p) => !p.flight && p.cost <= meta.postmarks);
  const pick =
    affordable.find((p) => p.wakes) ??
    affordable.find((p) => p.pilot) ??
    [...affordable].sort((a, b) => b.cost - a.cost)[0];
  if (pick) return { text: `You can afford ${pick.title}.`, pageId: pick.id };
  const flight = open.find((p) => p.flight);
  if (flight) {
    return { text: `${flight.title} is on the desk. Fly it and the page is yours.`, pageId: flight.id };
  }
  const next = [...open].sort((a, b) => a.cost - b.cost)[0];
  if (next) {
    const missing = next.cost - meta.postmarks;
    return {
      text: `${missing} more ${missing === 1 ? 'Postmark' : 'Postmarks'} and ${next.title} is yours.`,
      pageId: next.id,
    };
  }
  return { text: 'Nothing on the desk today. Go and fly.', pageId: null };
}
