/**
 * Forward Save Migration for Winghound Roguelike Meta & Active Runs (docs/META_RULES.md).
 */

import { TOP_ASCENSION } from '../ascension';
import { isCheckpointValid } from '../challenges/flight';
import { type ChartPageId, isPilotUnlocked } from '../meta/chartPages';
import { createDefaultMetaSave, MAX_RUN_HISTORY, META_SAVE_VERSION } from '../meta/metaProgression';
import type { AscensionLevel, MetaSaveState, RunState } from '../types';
import { STORAGE_KEYS } from './storageKeys';

const asCount = (value: unknown): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};
const asStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/**
 * Version 3 sells the sets and pilots that flight logs used to hold. Whoever cleared such a log
 * keeps all of it: the new page comes with it.
 */
const SOLD_SINCE_V3: Partial<Record<string, ChartPageId>> = { C1: 'P30', C2: 'P31', C4: 'P32', C3: 'P33' };

const withSoldPages = (pages: string[]): string[] => [
  ...new Set(pages.flatMap((id) => [...(SOLD_SINCE_V3[id] ? [SOLD_SINCE_V3[id]] : []), id])),
];

/** A flight log left half flown can only go on if it still has that stage. */
function withValidCheckpoints(records: MetaSaveState['flightLogs']): MetaSaveState['flightLogs'] {
  return Object.fromEntries(
    Object.entries(records).map(([id, record]) => {
      const { checkpoint, ...rest } = record;
      const valid = checkpoint && isCheckpointValid(id, checkpoint);
      return [id, valid ? record : rest];
    })
  );
}

/**
 * Version 2 (Buster's Chart) starts everyone on a fresh chart: older saves are dropped on purpose.
 * Later versions must add a forward step here instead.
 */
export function migrateMetaSave(raw: unknown): MetaSaveState {
  const defaults = createDefaultMetaSave();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<MetaSaveState>;
  const version = asCount(obj.version);
  if (version < 2) return defaults;
  const savedPages = asStrings(obj.restoredPages);
  const restoredPages = version < 3 ? withSoldPages(savedPages) : savedPages;

  return {
    ...defaults,
    ...obj,
    version: META_SAVE_VERSION,
    totalRuns: asCount(obj.totalRuns),
    totalWins: asCount(obj.totalWins),
    totalBossesDefeated: asCount(obj.totalBossesDefeated),
    // A save that had already won at the old top rank gets the rank added after it.
    maxUnlockedAscension: Math.min(
      TOP_ASCENSION,
      Math.max(asCount(obj.maxUnlockedAscension), asCount(Number(obj.highestAscensionCleared ?? -1) + 1))
    ) as AscensionLevel,
    highestAscensionCleared: Number(obj.highestAscensionCleared ?? -1),
    bestScore: asCount(obj.bestScore),
    postmarks: asCount(obj.postmarks),
    restoredPages,
    playedBeats: asStrings(obj.playedBeats),
    seenPages: asStrings(obj.seenPages),
    disabledUpgrades: asStrings(obj.disabledUpgrades),
    knownRoute: obj.knownRoute ?? null,
    // Saves from before the trigger lesson: anyone who has won a run does not need it.
    triggerLinked: obj.triggerLinked ?? asCount(obj.totalWins) > 0,
    bossKills: obj.bossKills ?? {},
    bossLosses: obj.bossLosses ?? {},
    flightLogs: withValidCheckpoints(obj.flightLogs ?? {}),
    ascensionByPlane: obj.ascensionByPlane ?? {},
    chillMode: Boolean(obj.chillMode ?? false),
    landingsByPlane: obj.landingsByPlane ?? {},
    runHistory: Array.isArray(obj.runHistory) ? obj.runHistory.slice(0, MAX_RUN_HISTORY) : [],
    seenBiomes: asStrings(obj.seenBiomes),
    seenBanterIds: asStrings(obj.seenBanterIds),
    seenRelicLoreBadge: Boolean(obj.seenRelicLoreBadge ?? false),
    seenWorldChatter: asStrings(obj.seenWorldChatter),
    nyxWait: obj.nyxWait ?? null,
    lastPlaneId: isPilotUnlocked({ ...defaults, ...obj, restoredPages }, obj.lastPlaneId ?? 'terrier')
      ? (obj.lastPlaneId ?? 'terrier')
      : 'terrier',
  };
}

export function loadMetaSave(): MetaSaveState {
  try {
    const text = localStorage.getItem(STORAGE_KEYS.META);
    if (!text) return createDefaultMetaSave();
    return migrateMetaSave(JSON.parse(text));
  } catch {
    return createDefaultMetaSave();
  }
}

export function saveMetaSave(meta: MetaSaveState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.META, JSON.stringify(meta));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function loadActiveRun(): RunState | null {
  try {
    const text = localStorage.getItem(STORAGE_KEYS.ACTIVE_RUN);
    if (!text) return null;
    const parsed = JSON.parse(text) as RunState;
    if (!parsed || !parsed.runId || !parsed.barrel || !parsed.map) return null;
    // Runs from before Buster's Chart carry no pools and belong to a save that was reset.
    if (!parsed.modulePool || !parsed.relicPool) return null;
    // Saved inside a Hangar from before its stations were random: keep what it had.
    parsed.hangarStations ??= parsed.activeHangarNodeId ? ['forge', 'tune_up'] : [];
    parsed.hangarTradeOrder ??= [];
    if (parsed.chillMode) parsed.ascension = 0;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveRun(run: RunState | null): void {
  try {
    if (!run) {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_RUN);
    } else {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_RUN, JSON.stringify(run));
    }
  } catch {
    // Ignore storage errors
  }
}
