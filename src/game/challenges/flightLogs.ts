/**
 * The flight logs: fixed flights with one twist each (docs/CHALLENGE_RULES.md).
 * Numbers are tuned with `npx tsx scripts/flightLogSim.ts`.
 */
import type { SceneLine } from '../story/postStory';
import type { BossKindId, FlightRules, ModuleArchetypeId } from '../types';

export type FlightLogId = 'C10' | 'C1' | 'C7';
export type FlightLevel = 'easy' | 'medium' | 'hard';

/** What the sorting room does to the barrel before a fight. */
export type SortingRule = 'free' | 'jammed' | 'reversed' | 'welded';

export interface PlannedFight {
  name: string;
  kind: 'skirmish' | 'elite' | 'boss';
  boss?: { kind: BossKindId; name: string; hullMult: number };
  rules?: Partial<FlightRules>;
  sorting?: SortingRule;
  /** Hull given back once the fight is won. */
  repairAfter?: number;
}

export interface FlightLog {
  id: FlightLogId;
  title: string;
  level: FlightLevel;
  /** Whose log it is, as Odile files it. */
  from: string;
  twist: string;
  goldGoal: string;
  hull: number;
  slots: number;
  /** In barrel order. What does not fit in `slots` starts on the tray. */
  modules: readonly ModuleArchetypeId[];
  /** What the player decides before each fight. */
  prep: 'none' | 'sorting' | 'betting';
  fights: readonly PlannedFight[];
  opening: SceneLine;
  cleared: readonly SceneLine[];
}

const SHORT = [
  [3, 1, 0],
  [3, 0, 2],
] as const;

const PALE_SKY: Partial<FlightRules> = {
  bulletsReturn: true,
  maxEnemyBullets: 60,
  enemyHullMult: 0.75,
  twist: { name: 'Return to Sender', rule: 'Every bullet bounces once. Pale ones are on their way back.' },
};

/** A six-slot barrel is far stronger than usual for Act 1, so the cats are tougher. */
const SORTING_FIGHT: Partial<FlightRules> = { enemyHullMult: 1.7 };

const TABLE_TWIST = { name: "Calloway's Ante", rule: 'Win the duel and the table pays double.' };

export const FLIGHT_LOGS: Record<FlightLogId, FlightLog> = {
  C10: {
    id: 'C10',
    title: 'The Sorting Room',
    level: 'easy',
    from: "Odile's training book",
    twist: 'Sort the barrel before every fight. The rule changes each time.',
    goldGoal: 'Fill every usable slot, with every module working, in all five fights.',
    hull: 100,
    slots: 6,
    modules: [
      'on_shatter_trigger',
      'on_hit_trigger',
      'rivet_bolt',
      'twin_barrel',
      'heavy_brass',
      'rapid_breech',
      'flak_canister',
      'clockwork_mine',
    ],
    prep: 'sorting',
    fights: [
      { name: 'First sack', kind: 'skirmish', sorting: 'free', rules: SORTING_FIGHT },
      {
        name: 'Jammed slot',
        kind: 'skirmish',
        sorting: 'jammed',
        rules: SORTING_FIGHT,
        repairAfter: 40,
      },
      { name: 'Right to left', kind: 'skirmish', sorting: 'reversed', rules: SORTING_FIGHT },
      {
        name: 'Welded pair',
        kind: 'skirmish',
        sorting: 'welded',
        rules: SORTING_FIGHT,
        repairAfter: 30,
      },
      { name: 'Ace squadron', kind: 'elite', sorting: 'free', rules: SORTING_FIGHT },
    ],
    opening: {
      speaker: 'odile_fairweather',
      text: 'Every hand here started in the sorting room. Things go wrong when they go in the wrong order.',
    },
    cleared: [{ speaker: 'odile_fairweather', text: "You'll do. Backwards, too." }],
  },
  C1: {
    id: 'C1',
    title: 'Return to Sender',
    level: 'medium',
    from: 'A letter in the returns tray, never signed for',
    twist: 'Every enemy bullet bounces once off the edge. So do your own shots.',
    goldGoal: 'Finish the Baron with a bounced shot.',
    hull: 110,
    slots: 4,
    modules: ['ricochet_fins', 'sawtooth_disc', 'on_bounce_trigger', 'rivet_bolt'],
    prep: 'none',
    fights: [
      { name: 'Headwind', kind: 'skirmish', rules: { ...PALE_SKY, waves: SHORT } },
      { name: 'Second attempt', kind: 'skirmish', rules: PALE_SKY, repairAfter: 30 },
      { name: 'Third attempt', kind: 'skirmish', rules: PALE_SKY, repairAfter: 30 },
      { name: 'Ace squadron', kind: 'elite', rules: PALE_SKY },
      {
        name: 'Baron von Whiskers',
        kind: 'boss',
        boss: { kind: 'boss_zeppelin', name: 'Baron von Whiskers', hullMult: 0.75 },
        rules: { ...PALE_SKY, skipEveryBossShell: 4 },
      },
    ],
    opening: {
      speaker: 'odile_fairweather',
      text: 'This one has been out and back more times than I have. Always the same wind.',
    },
    cleared: [
      {
        speaker: null,
        text: 'The wind drops. For once the envelope stays where it is put, still sealed. It is addressed to Nyx.',
      },
      { speaker: 'barnaby', text: "That's Buster's hand." },
      { speaker: 'odile_fairweather', text: "Then it isn't ours to open." },
    ],
  },
  C7: {
    id: 'C7',
    title: "Calloway's Ante",
    level: 'hard',
    from: "Rook's own log",
    twist: 'Three duels with Rook. Bet hull before each one, and win back double.',
    goldGoal: 'Leave the table with 60 hull or more.',
    hull: 100,
    slots: 7,
    modules: [
      'twin_barrel',
      'rivet_bolt',
      'on_hit_trigger',
      'heavy_brass',
      'homing_wasp',
      'rapid_breech',
      'flak_canister',
    ],
    prep: 'betting',
    fights: [1, 1.1, 1.2].map((hullMult, i) => ({
      name: ['First hand', 'Second hand', 'Last hand'][i],
      kind: 'boss',
      boss: { kind: 'boss_rook', name: 'Rook Calloway', hullMult },
      rules: { twist: TABLE_TWIST, damageMult: 1.4 },
    })),
    opening: { speaker: 'rook_calloway', text: 'House rules. Nobody leaves the table early.' },
    cleared: [
      {
        speaker: 'rook_calloway',
        text: 'Buster wrote the letter. Striking me off was my idea. Nobody believes a crook, I told him, so make me one.',
      },
      { speaker: 'barnaby', text: 'You gave up your number for him.' },
      { speaker: 'rook_calloway', text: 'I put it on the table. I never said I lost it.' },
    ],
  },
};

export function getFlightLog(id: string): FlightLog | undefined {
  return (FLIGHT_LOGS as Partial<Record<string, FlightLog>>)[id];
}
