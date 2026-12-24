/**
 * Forward Save Migration for Winghound Roguelike Meta & Active Runs (docs/META_RULES.md).
 */

import { createDefaultMetaSave, META_SAVE_VERSION } from '../meta/metaProgression';
import type { AscensionLevel, MetaSaveState, RunState } from '../types';
import { STORAGE_KEYS } from './storageKeys';

export function migrateMetaSave(raw: unknown): MetaSaveState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultMetaSave();
  }
  const obj = raw as Partial<MetaSaveState>;
  const defaults = createDefaultMetaSave();
  const maxAsc = Math.max(
    0,
    Math.min(5, Number(obj.maxUnlockedAscension ?? 0))
  ) as AscensionLevel;

  return {
    version: META_SAVE_VERSION,
    totalRuns: Number(obj.totalRuns ?? defaults.totalRuns),
    totalWins: Number(obj.totalWins ?? defaults.totalWins),
    totalBossesDefeated: Number(obj.totalBossesDefeated ?? defaults.totalBossesDefeated),
    pack1Unlocked: Boolean(obj.pack1Unlocked),
    mothUnlocked: Boolean(obj.mothUnlocked),
    maxUnlockedAscension: maxAsc,
    highestAscensionCleared: Number(obj.highestAscensionCleared ?? -1),
    bestScore: Number(obj.bestScore ?? 0),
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
