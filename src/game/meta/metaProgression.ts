/**
 * Strictly Horizontal Meta Progression & Solar Crown Ascension Ranks 0-5 (docs/META_RULES.md).
 * Zero vertical stat trees (+% HP / +% DMG grind).
 */

import type { AscensionLevel, MetaSaveState } from '../types';

export const META_SAVE_VERSION = 1;

export interface AscensionRuleDef {
  rank: AscensionLevel;
  title: string;
  summary: string;
}

export const SOLAR_CROWN_ASCENSIONS: Record<AscensionLevel, AscensionRuleDef> = {
  0: {
    rank: 0,
    title: 'Rank 0 · Standard Sortie',
    summary: 'Baseline 3-Act Sky Chart balance.',
  },
  1: {
    rank: 1,
    title: 'Rank 1 · Ace Vigilance',
    summary: 'Ace Elites gain +10% Hull and sharper squad formations.',
  },
  2: {
    rank: 2,
    title: 'Rank 2 · Heavy Ordnance',
    summary: 'Enemy shots deal +2 flat damage; Boss recovery heals 25% Hull instead of 40%.',
  },
  3: {
    rank: 3,
    title: 'Rank 3 · Iron Crown Bosses',
    summary: 'Act Bosses gain +15% Hull and faster phase transitions.',
  },
  4: {
    rank: 4,
    title: 'Rank 4 · Tightened Supply',
    summary: 'Enemy shots deal +4 flat damage total and Bazaar prices rise 15%.',
  },
  5: {
    rank: 5,
    title: 'Rank 5 · Solar Crown Sovereign',
    summary: 'Act Bosses gain +20% additional Hull for the ultimate dogfight test.',
  },
};

export function createDefaultMetaSave(): MetaSaveState {
  return {
    version: META_SAVE_VERSION,
    totalRuns: 0,
    totalWins: 0,
    totalBossesDefeated: 0,
    pack1Unlocked: false,
    mothUnlocked: false,
    maxUnlockedAscension: 0,
    highestAscensionCleared: -1,
    bestScore: 0,
  };
}

export function recordRunCompletionInMeta(
  prev: MetaSaveState,
  outcome: {
    won: boolean;
    ascension: AscensionLevel;
    bossesDefeatedInRun: number;
    score: number;
  }
): { nextMeta: MetaSaveState; newlyUnlocked: string[] } {
  const newlyUnlocked: string[] = [];
  const totalBossesDefeated = prev.totalBossesDefeated + outcome.bossesDefeatedInRun;
  const pack1Unlocked = prev.pack1Unlocked || totalBossesDefeated >= 2;
  if (pack1Unlocked && !prev.pack1Unlocked) {
    newlyUnlocked.push('Pack 1 Ordnance (Cryo & Acid Specialists)');
  }

  const mothUnlocked = prev.mothUnlocked || outcome.won;
  if (mothUnlocked && !prev.mothUnlocked) {
    newlyUnlocked.push("Starter Plane: Alchemist's Moth");
  }

  let maxUnlockedAscension = prev.maxUnlockedAscension;
  let highestAscensionCleared = prev.highestAscensionCleared;
  if (outcome.won) {
    highestAscensionCleared = Math.max(highestAscensionCleared, outcome.ascension);
    if (outcome.ascension >= prev.maxUnlockedAscension && prev.maxUnlockedAscension < 5) {
      maxUnlockedAscension = (prev.maxUnlockedAscension + 1) as AscensionLevel;
      newlyUnlocked.push(`Solar Crown Ascension Rank ${maxUnlockedAscension}`);
    }
  }

  return {
    nextMeta: {
      ...prev,
      totalRuns: prev.totalRuns + 1,
      totalWins: prev.totalWins + (outcome.won ? 1 : 0),
      totalBossesDefeated,
      pack1Unlocked,
      mothUnlocked,
      maxUnlockedAscension,
      highestAscensionCleared,
      bestScore: Math.max(prev.bestScore, outcome.score),
    },
    newlyUnlocked,
  };
}
