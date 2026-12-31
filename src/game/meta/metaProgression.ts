/**
 * What a finished run is worth: Postmarks, boss records and Ascension ranks (docs/META_RULES.md).
 * What Postmarks buy is in `chartPages.ts`.
 */

import { SOLAR_CROWN_ASCENSIONS, TOP_ASCENSION } from '../ascension';
import { getStarterPlane } from '../airframes/starterPlanes';
import { MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { getBossRelic, getRelicDef } from '../relics/relicCatalog';
import { countNyxWait, getNyxWire, pickOdileLine } from '../story/odileLines';
import type {
  AscensionLevel,
  BossKindId,
  MetaSaveState,
  ModuleArchetypeId,
  PostLanding,
  RelicId,
  RunEndOutcome,
  RunHistoryEntry,
  RunState,
  StarterPlaneId,
} from '../types';
import {
  CHART_PAGES,
  CHART_SHEETS,
  type ChartPageId,
  type ChartSheetId,
  getBossAct,
  getBossName,
  getNewcomer,
  getNyxTalk,
  getPageStatus,
  hasBeaten,
} from './chartPages';

export type RunUnlockAward =
  | {
      kind: 'altitude';
      level: AscensionLevel;
      title: string;
      summary: string;
    }
  | {
      kind: 'boss_relic';
      relicId: RelicId;
      name: string;
      summary: string;
      bossKind: BossKindId;
      bossName: string;
    }
  | {
      kind: 'chart_sheet';
      sheetId: ChartSheetId;
      title: string;
      openPageCount: number;
      detail: string;
    }
  | {
      kind: 'chart_page';
      pageId: ChartPageId;
      title: string;
      isFlightLog: boolean;
      detail: string;
      pilotId?: StarterPlaneId;
      moduleIds?: readonly ModuleArchetypeId[];
      relicIds?: readonly RelicId[];
    };

export const META_SAVE_VERSION = 3;
export const MAX_RUN_HISTORY = 10;

/** The altitude last chosen, on any plane. The next run starts from it. */
export function getLastAltitude(meta: MetaSaveState): AscensionLevel {
  return Math.min(meta.ascensionByPlane[meta.lastPlaneId] ?? 0, meta.maxUnlockedAscension) as AscensionLevel;
}

export function createDefaultMetaSave(): MetaSaveState {
  return {
    version: META_SAVE_VERSION,
    totalRuns: 0,
    totalWins: 0,
    totalBossesDefeated: 0,
    maxUnlockedAscension: 0,
    highestAscensionCleared: -1,
    bestScore: 0,
    postmarks: 0,
    restoredPages: [],
    bossKills: {},
    bossLosses: {},
    playedBeats: [],
    landingsByPlane: {},
    firstRunWon: false,
    triggerLinked: false,
    disabledUpgrades: [],
    seenPages: [],
    knownRoute: null,
    lastPlaneId: 'terrier',
    ascensionByPlane: {},
    chillMode: false,
    lossStreak: 0,
    lastLandingAt: 0,
    nyxWait: null,
    lastLanding: null,
    flightLogs: {},
    runHistory: [],
    seenBiomes: [],
    seenBanterIds: [],
    seenRelicLoreBadge: false,
    seenWorldChatter: [],
  };
}

const POSTMARKS = {
  flew: 2,
  bossByAct: { 1: 3, 2: 4, 3: 5 },
  firstKill: 5,
  maxElites: 3,
  perAscensionRank: 2,
} as const;

function getPayout(
  meta: MetaSaveState,
  run: RunState,
  won: boolean
): PostLanding['payout'] {
  const payout: PostLanding['payout'] = [];
  if (run.nodesCleared > 0) payout.push({ label: 'Mail delivered', amount: POSTMARKS.flew });
  for (const boss of run.bossesBeaten) {
    payout.push({ label: getBossName(boss), amount: POSTMARKS.bossByAct[getBossAct(boss)] });
    if (!hasBeaten(meta, boss)) {
      payout.push({ label: 'Beaten for the first time', amount: POSTMARKS.firstKill });
    }
  }
  const elites = Math.min(POSTMARKS.maxElites, run.elitesSlain);
  if (elites > 0) payout.push({ label: 'Ace squadrons', amount: elites });
  const effectiveAscension = run.chillMode ? 0 : run.ascension;
  if (won && effectiveAscension > 0) {
    payout.push({
      label: `Won at Altitude ${effectiveAscension}`,
      amount: effectiveAscension * POSTMARKS.perAscensionRank,
    });
  }
  return payout;
}

function countBosses(
  tally: MetaSaveState['bossKills'],
  bosses: readonly BossKindId[]
): MetaSaveState['bossKills'] {
  const next = { ...tally };
  for (const boss of bosses) next[boss] = (next[boss] ?? 0) + 1;
  return next;
}

function buildRunHistoryEntry(
  run: RunState,
  outcome: RunEndOutcome,
  lostTo: BossKindId | null,
  now: number
): RunHistoryEntry {
  return {
    id: run.runId,
    endedAt: now,
    outcome,
    planeId: run.planeId,
    ascension: run.chillMode ? 0 : run.ascension,
    ...(run.chillMode ? { chillMode: true } : {}),
    actReached: run.act,
    nodesCleared: run.nodesCleared,
    kills: run.totalKills,
    score: run.score,
    clearTimeSec: Math.round(run.elapsedCombatSec ?? 0),
    seed: run.seed,
    bossesBeaten: [...run.bossesBeaten],
    lostTo,
    barrel: run.barrel.slots.map((slot) =>
      slot ? { archetypeId: slot.archetypeId, upgraded: slot.upgraded } : null
    ),
    relicIds: [...run.relicIds],
  };
}

function describeOpenedPage(page: (typeof CHART_PAGES)[number]): string {
  if (page.pilot) {
    const plane = getStarterPlane(page.pilot);
    return `Recruit ${plane.pilotName} (${plane.name}) at the Post.`;
  }
  if (page.strength) {
    return `${page.strength.summary} Now open to restore at the Post.`;
  }
  if (page.flight) {
    const rewards = [
      ...(page.modules?.map((id) => MODULE_BLUEPRINTS[id].name) ?? []),
      ...(page.relics?.map((id) => getRelicDef(id).name) ?? []),
    ];
    return rewards.length > 0
      ? `New flight log on Odile's desk — clear it to unlock ${rewards.join(' & ')}.`
      : `New flight log ready to fly at the Post.`;
  }
  const pieces = [
    ...(page.modules?.map((id) => MODULE_BLUEPRINTS[id].name) ?? []),
    ...(page.relics?.map((id) => getRelicDef(id).name) ?? []),
  ];
  if (pieces.length > 0) {
    const list = pieces.length > 3 ? `${pieces.slice(0, 3).join(', ')} +${pieces.length - 3} more` : pieces.join(', ');
    return `Now open at the Post: ${list}.`;
  }
  if (page.wakes) {
    return `Now open at the Post — wakes ${getBossName(page.wakes)}.`;
  }
  return 'New chart page open to restore at the Post.';
}

/**
 * Lands a finished run at the Winghound Post. `run` must already include its last fight.
 * Quitting before a single fight was won leaves the save untouched.
 */
export function landRun(
  prev: MetaSaveState,
  run: RunState,
  end: {
    outcome: RunEndOutcome;
    hullShare?: number;
    lostTo?: BossKindId | null;
    bossLowestHpPct?: number;
  },
  now = Date.now()
): { nextMeta: MetaSaveState; newlyUnlocked: string[]; unlockAwards: RunUnlockAward[] } {
  if (end.outcome === 'quit' && run.nodesCleared === 0) {
    return { nextMeta: prev, newlyUnlocked: [], unlockAwards: [] };
  }
  const won = end.outcome === 'won';
  const lostTo = end.lostTo ?? null;
  const newlyUnlocked: string[] = [];
  const unlockAwards: RunUnlockAward[] = [];
  const nyxTalk = getNyxTalk(prev);
  const metNyx = run.bossesBeaten.includes('boss_nyx_void') || lostTo === 'boss_nyx_void';

  let maxUnlockedAscension = prev.maxUnlockedAscension;
  if (
    won &&
    !run.chillMode &&
    run.ascension >= prev.maxUnlockedAscension &&
    prev.maxUnlockedAscension < TOP_ASCENSION
  ) {
    maxUnlockedAscension = (prev.maxUnlockedAscension + 1) as AscensionLevel;
    newlyUnlocked.push(`Altitude ${maxUnlockedAscension}`);
    const asc = SOLAR_CROWN_ASCENSIONS[maxUnlockedAscension];
    unlockAwards.push({
      kind: 'altitude',
      level: maxUnlockedAscension,
      title: asc.title,
      summary: asc.summary,
    });
  }

  for (const boss of new Set(run.bossesBeaten)) {
    if (!hasBeaten(prev, boss)) {
      const relic = getBossRelic(boss);
      newlyUnlocked.push(`${relic.name}: caches and Bazaars can now hold it`);
      unlockAwards.push({
        kind: 'boss_relic',
        relicId: relic.id,
        name: relic.name,
        summary: relic.summary,
        bossKind: boss,
        bossName: getBossName(boss),
      });
    }
  }

  const payout = getPayout(prev, run, won);
  const total = payout.reduce((sum, p) => sum + p.amount, 0);
  const historyEntry = buildRunHistoryEntry(run, end.outcome, lostTo, now);
  const prevHistory = Array.isArray(prev.runHistory) ? prev.runHistory : [];
  const nextMeta: MetaSaveState = {
    ...prev,
    totalRuns: prev.totalRuns + 1,
    totalWins: prev.totalWins + (won ? 1 : 0),
    totalBossesDefeated: prev.totalBossesDefeated + run.bossesBeaten.length,
    firstRunWon: prev.firstRunWon || (won && prev.totalRuns === 0),
    maxUnlockedAscension,
    highestAscensionCleared:
      won && !run.chillMode
        ? Math.max(prev.highestAscensionCleared, run.ascension)
        : prev.highestAscensionCleared,
    bestScore: Math.max(prev.bestScore, run.score),
    postmarks: prev.postmarks + total,
    bossKills: countBosses(prev.bossKills, run.bossesBeaten),
    bossLosses: countBosses(prev.bossLosses, lostTo ? [lostTo] : []),
    nyxWait: countNyxWait(prev, metNyx),
    playedBeats:
      nyxTalk && metNyx
        ? [...prev.playedBeats, nyxTalk]
        : prev.playedBeats,
    landingsByPlane: {
      ...prev.landingsByPlane,
      [run.planeId]: (prev.landingsByPlane[run.planeId] ?? 0) + 1,
    },
    lossStreak: won ? 0 : prev.lossStreak + (end.outcome === 'lost' ? 1 : 0),
    lastLandingAt: now,
    runHistory: [historyEntry, ...prevHistory].slice(0, MAX_RUN_HISTORY),
  };

  // Detect newly opened Chart Sheets and newly unsealed Chart Pages / Flight Logs for celebratory debrief display.
  const newlyOpenedSheetIds = new Set<ChartSheetId>();
  for (const sheet of CHART_SHEETS) {
    if (!sheet.isOpen(prev) && sheet.isOpen(nextMeta)) {
      newlyOpenedSheetIds.add(sheet.id);
      const openPageCount = CHART_PAGES.filter(
        (p) => !p.flight && p.sheet === sheet.id && getPageStatus(p, nextMeta).state === 'open'
      ).length;
      unlockAwards.push({
        kind: 'chart_sheet',
        sheetId: sheet.id,
        title: sheet.title,
        openPageCount,
        detail:
          openPageCount > 0
            ? `${openPageCount} new ${openPageCount === 1 ? 'page' : 'pages'} unrolled and ready at Odile's desk.`
            : 'A new chart sheet has unrolled at Odile\'s desk.',
      });
    }
  }

  for (const page of CHART_PAGES) {
    if (newlyOpenedSheetIds.has(page.sheet) && !page.flight) continue;
    const prevState = getPageStatus(page, prev).state;
    const nextState = getPageStatus(page, nextMeta).state;
    if (prevState !== 'open' && nextState === 'open') {
      unlockAwards.push({
        kind: 'chart_page',
        pageId: page.id,
        title: page.title,
        isFlightLog: Boolean(page.flight),
        detail: describeOpenedPage(page),
        pilotId: page.pilot,
        moduleIds: page.modules,
        relicIds: page.relics,
      });
    }
  }

  const effectiveAscension: AscensionLevel = run.chillMode ? 0 : run.ascension;
  nextMeta.lastLanding = {
    outcome: end.outcome,
    planeId: run.planeId,
    act: run.act,
    payout,
    total,
    scenePlayed: false,
    odileLine: pickOdileLine(nextMeta, prev.lastLandingAt, {
      outcome: end.outcome,
      act: run.act,
      hullShare: end.hullShare ?? 1,
      lostTo,
      lostToNewcomer: lostTo !== null && lostTo === getNewcomer(prev),
      beatenThisRun: run.bossesBeaten,
      now,
      planeId: run.planeId,
      ascension: effectiveAscension,
      bossLowestHpPct: end.bossLowestHpPct,
      flawlessBossKind: run.flawlessBossKind ?? null,
      baronCracked: Boolean(run.baronCracked),
      firstAltitudeLanding:
        effectiveAscension >= 1 &&
        !prev.runHistory.some((h) => h.ascension >= 1),
    }),
  };
  // A more pressing remark can go first. The wire then waits for the next landing.
  if (nextMeta.nyxWait && nextMeta.lastLanding.odileLine === getNyxWire(nextMeta)) {
    nextMeta.nyxWait = { ...nextMeta.nyxWait, runs: null };
  }
  return { nextMeta, newlyUnlocked, unlockAwards };
}
