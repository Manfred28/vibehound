/**
 * What a finished run is worth: Postmarks, boss records and Ascension ranks (docs/META_RULES.md).
 * What Postmarks buy is in `chartPages.ts`.
 */

import { TOP_ASCENSION } from '../ascension';
import { getBossRelic } from '../relics/relicCatalog';
import { pickOdileLine } from '../story/odileLines';
import type {
  AscensionLevel,
  BossKindId,
  MetaSaveState,
  PostLanding,
  RunEndOutcome,
  RunHistoryEntry,
  RunState,
} from '../types';
import { getBossAct, getBossName, getNewcomer, getNyxTalk, hasBeaten } from './chartPages';

export const META_SAVE_VERSION = 3;
export const MAX_RUN_HISTORY = 10;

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
    lossStreak: 0,
    lastLandingAt: 0,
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
  if (won && run.ascension > 0) {
    payout.push({
      label: `Won at Altitude ${run.ascension}`,
      amount: run.ascension * POSTMARKS.perAscensionRank,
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
    ascension: run.ascension,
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
): { nextMeta: MetaSaveState; newlyUnlocked: string[] } {
  if (end.outcome === 'quit' && run.nodesCleared === 0) {
    return { nextMeta: prev, newlyUnlocked: [] };
  }
  const won = end.outcome === 'won';
  const lostTo = end.lostTo ?? null;
  const newlyUnlocked: string[] = [];
  const nyxTalk = getNyxTalk(prev);

  let maxUnlockedAscension = prev.maxUnlockedAscension;
  if (won && run.ascension >= prev.maxUnlockedAscension && prev.maxUnlockedAscension < TOP_ASCENSION) {
    maxUnlockedAscension = (prev.maxUnlockedAscension + 1) as AscensionLevel;
    newlyUnlocked.push(`Altitude ${maxUnlockedAscension}`);
  }

  for (const boss of new Set(run.bossesBeaten)) {
    if (!hasBeaten(prev, boss)) {
      newlyUnlocked.push(`${getBossRelic(boss).name}: caches and Bazaars can now hold it`);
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
    highestAscensionCleared: won
      ? Math.max(prev.highestAscensionCleared, run.ascension)
      : prev.highestAscensionCleared,
    bestScore: Math.max(prev.bestScore, run.score),
    postmarks: prev.postmarks + total,
    bossKills: countBosses(prev.bossKills, run.bossesBeaten),
    bossLosses: countBosses(prev.bossLosses, lostTo ? [lostTo] : []),
    playedBeats:
      nyxTalk && (run.bossesBeaten.includes('boss_nyx_void') || lostTo === 'boss_nyx_void')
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
      ascension: run.ascension,
      bossLowestHpPct: end.bossLowestHpPct,
      flawlessBossKind: run.flawlessBossKind ?? null,
      baronCracked: Boolean(run.baronCracked),
      firstAltitudeLanding:
        run.ascension >= 1 &&
        !prev.runHistory.some((h) => h.ascension >= 1),
    }),
  };
  return { nextMeta, newlyUnlocked };
}
