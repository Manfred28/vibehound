/**
 * The flight logs: fixed flights with one twist each (docs/CHALLENGE_RULES.md).
 * Numbers are tuned with `npx tsx scripts/flightLogSim.ts`.
 */
import { letterLine } from '../story/letters';
import { say, type SceneLine } from '../story/sceneTypes';
import type {
  BossKindId,
  FlatDefenseProfile,
  FlightRules,
  ModuleArchetypeId,
  RelicId,
  StarterPlaneId,
} from '../types';

export type FlightLogId = 'C10' | 'C1' | 'C7' | 'C5' | 'C2' | 'C9' | 'C11' | 'C4' | 'C3' | 'C6' | 'C8' | 'C12';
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
  /** Heard on the radio before the fight. */
  radio?: readonly SceneLine[];
  /** Whose sky is behind the fight. */
  biome?: 1 | 2 | 3 | 4;
  /** Empty Chamber: take one of these, or none, before the fight. */
  offers?: {
    squad: string;
    modules: readonly ModuleArchetypeId[];
    suits: ModuleArchetypeId;
    /** Taking one means going without the last repair. */
    costsRepair?: boolean;
  };
}

export interface FlightCrew {
  relics: readonly RelicId[];
  modules: readonly ModuleArchetypeId[];
  /** Boss hull, so that every pilot has the same chance. */
  bossHull: number;
}

export interface FlightLog {
  id: FlightLogId;
  title: string;
  level: FlightLevel;
  /** Whose log it is, as Odile files it. */
  from: string;
  twist: string;
  goldGoal: string;
  plane: StarterPlaneId;
  relics?: readonly RelicId[];
  /** What differs from the plane's usual flying. */
  handling?: Partial<Pick<FlatDefenseProfile, 'dashCharges' | 'dashCooldownSec'>>;
  /** Extra fire rate per empty slot. A plane with every offer refused fires at the normal rate. */
  emptySlotRate?: number;
  /** Seconds on the clock for the whole flight. */
  clockSec?: number;
  /** Seconds the spring holds, and what each boss winds back. */
  spring?: { sec: number; windSec: number };
  /** The Long Watch: any pilot, each with a set barrel. */
  crews?: Record<StarterPlaneId, FlightCrew>;
  /** Hull of the mail barge for the whole flight. */
  bargeHull?: number;
  hull: number;
  slots: number;
  /** In barrel order. What does not fit in `slots` starts on the tray. */
  modules: readonly ModuleArchetypeId[];
  /** What the player decides before each fight. */
  prep: 'none' | 'sorting' | 'betting' | 'offers' | 'crew';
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
  enemyHullMult: 0.62,
  twist: { name: 'Return to Sender', rule: 'Every bullet bounces once. Pale ones are on their way back.' },
};

/** A six-slot barrel is far stronger than usual for Act 1, so the cats are tougher. */
const SORTING_FIGHT: Partial<FlightRules> = { enemyHullMult: 1.4 };

const TABLE_TWIST = { name: "Calloway's Ante", rule: 'Win the duel and the table pays double.' };

const ESCORT: Partial<FlightRules> = {
  barge: { hull: 400, fullHull: 400, heal: 25 },
  enemyHullMult: 0.88,
  twist: { name: 'Escort Duty', rule: 'Lose the barge and the flight is over.' },
};

const EXPRESS: Partial<FlightRules> = {
  enemyHullMult: 0.9,
  clock: { sec: 130, fullSec: 130, gainCap: 15 },
  twist: { name: 'Express Delivery', rule: 'Roll through bullets to win back time.' },
};

const DEAD_STICK: Partial<FlightRules> = {
  enemyHullMult: 0.9,
  engine: { sec: 1.6, rate: 1.6 },
  critRollSec: 0.3,
  twist: { name: 'Dead Stick', rule: 'Roll to wake the guns.' },
};

const beatOf = (everySec: number): Partial<FlightRules> => ({
  rosterAct: 3,
  enemyHullMult: 1.35,
  damageMult: 1.5,
  beat: { everySec, bellSec: 0.4 },
  twist: { name: 'Keeping Time', rule: 'They fire together. Roll when the ring closes.' },
});

const COLD_FRONT: Partial<FlightRules> = {
  front: { speed: 1.6 },
  damageMult: 1.4,
  lightHullMult: 1.87,
  twist: { name: 'Cold Front', rule: 'Keep the bar full or they speed up.' },
};

const PLATED: Partial<FlightRules> = {
  plate: { stacks: 5 },
  enemyHullMult: 1.3,
  damageMult: 1.4,
  twist: { name: 'Bad Chemistry', rule: 'Five drops of acid open a plate.' },
};

const EMPTY_CHAMBER: Partial<FlightRules> = {
  enemyHullMult: 0.85,
  damageMult: 1.3,
  twist: { name: 'Empty Chamber', rule: 'Every empty slot makes the gun faster.' },
};

const LAST_FLIGHT: Partial<FlightRules> = {
  closingSky: { fromSec: 10, toSec: 35, share: 0.4, drain: 4 },
  waves: [
    [4, 1, 2],
    [4, 2, 2],
    [5, 2, 3],
  ],
  damageMult: 2,
  enemyHullMult: 2.25,
  enemyPace: 1.7,
  twist: { name: "Buster's Last Flight", rule: 'Stay below the cloud.' },
};

const LONG_WATCH: Partial<FlightRules> = {
  spring: { sec: 60, fullSec: 60 },
  damageMult: 1.9,
  twist: { name: 'The Long Watch', rule: 'When the spring runs down, everything speeds up.' },
};

const watchFight = (kind: BossKindId, name: string, hullMult: number): PlannedFight => ({
  name,
  kind: 'boss',
  boss: { kind, name, hullMult },
  rules: LONG_WATCH,
  repairAfter: 20,
});

export const FLIGHT_LOGS: Record<FlightLogId, FlightLog> = {
  C10: {
    id: 'C10',
    title: 'The Sorting Room',
    level: 'easy',
    from: "Odile's training book",
    twist: 'Sort the barrel before every fight. The rule changes each time.',
    goldGoal: 'Fill every usable slot, with every module working, in all five fights.',
    plane: 'terrier',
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
    plane: 'terrier',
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
        boss: { kind: 'boss_zeppelin', name: 'Baron von Whiskers', hullMult: 0.62 },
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
    plane: 'terrier',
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
    fights: [0.87, 0.96, 1.04].map((hullMult, i) => ({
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
  C5: {
    id: 'C5',
    title: 'Escort Duty',
    level: 'easy',
    from: "Bruiser's log, the night Buster vanished",
    twist: 'Keep the mail barge flying. Its ring repairs you, and cats that are closer to it shoot at it.',
    goldGoal: 'Bring the barge in with more than 200 hull.',
    plane: 'broadhead',
    bargeHull: 400,
    hull: 120,
    slots: 4,
    modules: ['heavy_brass', 'flak_canister', 'on_hit_trigger', 'brass_nova'],
    prep: 'none',
    fights: [
      { name: 'From the front', kind: 'skirmish', rules: { ...ESCORT, edges: ['top'] } },
      { name: 'Both flanks', kind: 'skirmish', rules: { ...ESCORT, edges: ['left', 'right'] } },
      { name: 'Both flanks again', kind: 'skirmish', rules: { ...ESCORT, edges: ['left', 'right'] } },
      { name: 'All around', kind: 'skirmish', rules: ESCORT },
      { name: 'Ace squadron', kind: 'elite', rules: ESCORT },
    ],
    opening: {
      speaker: 'sgt_bruiser',
      text: 'Stay on the barge. Whatever you see out there, stay on the barge.',
    },
    cleared: [
      say('sgt_bruiser', "That's the whole job. I only got it wrong the once."),
      say('sgt_bruiser', 'Brought them all in this time. Every one.'),
      { speaker: null, text: 'He paints the number on his cowling.' },
    ],
  },
  C2: {
    id: 'C2',
    title: 'Express Delivery',
    level: 'easy',
    from: "Pippa's first solo, 1929",
    twist: 'Beat the clock. Every bullet you roll through gives a second back.',
    goldGoal: 'Finish with 30 seconds left.',
    plane: 'swift',
    relics: ['slipstream_coil'],
    handling: { dashCharges: 3, dashCooldownSec: 0.6 },
    clockSec: 130,
    hull: 60,
    slots: 4,
    modules: ['deadeye_lens', 'arc_spark', 'on_crit_trigger', 'ball_lightning'],
    prep: 'none',
    fights: ['First street', 'Second street', 'Third street', 'Fourth street', 'Ace squadron'].map(
      (name, i) => ({
        name,
        kind: i === 4 ? 'elite' : 'skirmish',
        rules: EXPRESS,
        repairAfter: 15,
      })
    ),
    opening: {
      speaker: 'odile_fairweather',
      text: "'Careful is not slow. Careful is knowing which corner you can cut.' Off you go, dear.",
    },
    cleared: [
      {
        speaker: 'pippa_spark',
        text: "Best time in the book, and she wrote 'adequate'. I had it framed.",
      },
    ],
  },
  C9: {
    id: 'C9',
    title: 'Dead Stick',
    level: 'easy',
    from: "Barnaby's own log, the winter after Buster left",
    twist: 'The engine is dying. Your guns only fire for a moment after each roll.',
    goldGoal: 'Keep the guns silent for less than 30% of the fighting.',
    plane: 'terrier',
    relics: ['spring_loaded_breech'],
    handling: { dashCooldownSec: 2.8 },
    hull: 120,
    slots: 4,
    modules: ['deadeye_lens', 'rivet_bolt', 'on_kill_trigger', 'brass_nova'],
    prep: 'none',
    fights: [
      { name: 'Cough', kind: 'skirmish', rules: { ...DEAD_STICK, waves: SHORT } },
      { name: 'Splutter', kind: 'skirmish', rules: DEAD_STICK, repairAfter: 25 },
      { name: 'Choke', kind: 'skirmish', rules: DEAD_STICK },
      { name: 'Rattle', kind: 'skirmish', rules: DEAD_STICK, repairAfter: 25 },
      { name: 'Ace squadron', kind: 'elite', rules: DEAD_STICK },
    ],
    opening: {
      speaker: 'barnaby',
      text: "He always fixed this part. I kept thinking he'd walk in and take the wrench off me.",
    },
    cleared: [{ speaker: 'barnaby', text: 'Got it running.' }],
  },
  C11: {
    id: 'C11',
    title: 'Keeping Time',
    level: 'easy',
    from: "A conductor's score, found inside Purrdition's crown",
    twist: 'The whole sky fires on one beat. Roll when the ring closes on you.',
    goldGoal: 'Roll through 25 bullets.',
    plane: 'terrier',
    hull: 100,
    slots: 4,
    modules: ['burst_clock', 'rivet_bolt', 'on_hit_trigger', 'flak_canister'],
    prep: 'none',
    fights: [
      { name: 'First movement', kind: 'skirmish', rules: beatOf(1.6) },
      { name: 'Second movement', kind: 'skirmish', rules: beatOf(1.6), repairAfter: 25 },
      { name: 'Third movement', kind: 'skirmish', rules: beatOf(1.6) },
      { name: 'Faster', kind: 'skirmish', rules: beatOf(1.3), repairAfter: 25 },
      { name: 'Finale', kind: 'elite', rules: beatOf(1.3) },
    ],
    opening: { speaker: 'purrdition', text: 'At last. An audience that can count.' },
    cleared: [
      { speaker: 'barnaby', text: 'I know this one. Buster used to hum it over the sink.' },
    ],
  },
  C4: {
    id: 'C4',
    title: 'Cold Front',
    level: 'medium',
    from: 'A Post weather balloon, last reading',
    twist: 'Every enemy is too fast until it is cold. Keep its frost bar full.',
    goldGoal: "Freeze over six of Purrdition's attacks.",
    plane: 'terrier',
    hull: 100,
    slots: 4,
    modules: ['rapid_breech', 'hoarfrost_needle', 'on_shatter_trigger', 'glacial_pincer'],
    prep: 'none',
    fights: [
      { name: 'First frost', kind: 'skirmish', rules: { ...COLD_FRONT, waves: SHORT } },
      { name: 'Sleet', kind: 'skirmish', rules: COLD_FRONT, repairAfter: 30 },
      { name: 'Hail', kind: 'skirmish', rules: COLD_FRONT },
      { name: 'Whiteout', kind: 'skirmish', rules: COLD_FRONT, repairAfter: 30 },
      {
        name: 'Lord Purrdition',
        kind: 'boss',
        boss: { kind: 'boss_purrdition', name: 'Lord Purrdition', hullMult: 2 },
        rules: {
          ...COLD_FRONT,
          damageMult: 1.8,
          enemyPace: 1.6,
          twist: { name: 'Cold Front', rule: 'Freeze him over and his next attack is off.' },
        },
      },
    ],
    opening: { speaker: 'odile_fairweather', text: 'That balloon was over Elm Street in July.' },
    cleared: [
      {
        speaker: 'barnaby',
        text: "I've flown in every kind of weather. None of it ever leaned in to look.",
      },
    ],
  },
  C3: {
    id: 'C3',
    title: 'Bad Chemistry',
    level: 'medium',
    from: "Dr. Mottle's last day working for Nyx",
    twist: 'Steel plates stop almost everything until five drops of acid open them.',
    goldGoal: 'In one fight, let the acid finish every enemy.',
    plane: 'moth',
    relics: ['alchemical_condenser'],
    hull: 95,
    slots: 5,
    modules: ['rapid_breech', 'alkahest_catalyst', 'vitriol_ampoule', 'on_hit_trigger', 'blight_wasp'],
    prep: 'none',
    fights: [
      { name: 'First sample', kind: 'skirmish', rules: { ...PLATED, waves: SHORT } },
      { name: 'Second sample', kind: 'skirmish', rules: PLATED, repairAfter: 30 },
      { name: 'Third sample', kind: 'skirmish', rules: PLATED },
      { name: 'Last sample', kind: 'skirmish', rules: PLATED, repairAfter: 30 },
      {
        name: 'Ignis',
        kind: 'boss',
        boss: { kind: 'boss_ignis', name: 'Ignis', hullMult: 1.7 },
        rules: {
          ...PLATED,
          damageMult: 1.8,
          enemyPace: 1.5,
          twist: { name: 'Bad Chemistry', rule: 'Three plates. A new one is sealed for ten seconds.' },
        },
      },
    ],
    opening: {
      speaker: 'dr_mottle',
      text: 'The Baroness asked what would dissolve it. I am sorry to say I found out.',
    },
    cleared: [
      {
        speaker: 'dr_mottle',
        text: 'That was the day the sample hummed. I put down the flask and picked up my hat.',
      },
    ],
  },
  C6: {
    id: 'C6',
    title: 'Empty Chamber',
    level: 'medium',
    from: "Bruiser's log, the week after Buster vanished",
    twist: 'Empty slots make the gun faster. What you bolt in stays in.',
    goldGoal: 'Finish with 50 hull or more.',
    plane: 'broadhead',
    emptySlotRate: 0.25,
    hull: 120,
    slots: 8,
    modules: ['heavy_brass', 'rail_slug'],
    prep: 'offers',
    fights: [
      { name: 'Bare plane', kind: 'skirmish', rules: EMPTY_CHAMBER },
      {
        name: 'Scouts',
        kind: 'skirmish',
        rules: { ...EMPTY_CHAMBER, waves: [[4, 0, 0], [5, 0, 0], [4, 1, 0]] },
        repairAfter: 30,
        offers: {
          squad: 'Fast scouts, circling',
          modules: ['homing_vane', 'chaff_canister', 'ricochet_fins'],
          suits: 'homing_vane',
        },
      },
      {
        name: 'Column',
        kind: 'skirmish',
        rules: { ...EMPTY_CHAMBER, waves: [[2, 2, 0], [2, 2, 0], [2, 3, 0]] },
        offers: {
          squad: 'A tight column, heavies in front',
          modules: ['pierce_choke', 'clockwork_mine', 'voltaic_choke'],
          suits: 'pierce_choke',
        },
      },
      {
        name: 'Snipers',
        kind: 'skirmish',
        rules: { ...EMPTY_CHAMBER, waves: [[1, 0, 2], [2, 0, 3], [1, 1, 3]] },
        repairAfter: 30,
        offers: {
          squad: 'Snipers, a long way off',
          modules: ['deadeye_lens', 'cryo_choke', 'incendiary_flare'],
          suits: 'deadeye_lens',
        },
      },
      {
        name: 'The Vault King',
        kind: 'boss',
        boss: { kind: 'boss_vault_king', name: 'The Vault King', hullMult: 1.06 },
        rules: { ...EMPTY_CHAMBER, damageMult: 1.45, enemyPace: 1.1 },
        offers: {
          squad: 'The Vault King, in plate',
          modules: ['armor_shredder', 'homing_vane', 'clockwork_mine'],
          suits: 'armor_shredder',
          costsRepair: true,
        },
      },
    ],
    opening: {
      speaker: 'sgt_bruiser',
      text: "If it wasn't holding the wings on, it went over the side.",
    },
    cleared: [{ speaker: 'sgt_bruiser', text: "Funny. Flies better light. Didn't feel better." }],
  },
  C8: {
    id: 'C8',
    title: "Buster's Last Flight",
    level: 'medium',
    from: 'The last page of the chart, spring 1920',
    twist: 'The cloud comes down behind you. Clearing a wave pushes it back.',
    goldGoal: 'Catch all nine falling parts.',
    plane: 'terrier',
    hull: 100,
    slots: 4,
    modules: ['heavy_brass', 'rivet_bolt', 'on_expire_trigger', 'brass_nova'],
    prep: 'none',
    fights: [
      {
        name: 'Over the clouds',
        kind: 'skirmish',
        biome: 1,
        rules: LAST_FLIGHT,
        radio: [say('nyx_void', 'Loser buys breakfast.')],
      },
      {
        name: 'Down the shafts',
        kind: 'skirmish',
        biome: 2,
        rules: { ...LAST_FLIGHT, edges: ['left', 'right'] },
        repairAfter: 25,
        radio: [say('buster_hound', "There's somebody down there. He's waving.")],
      },
      {
        name: 'Through the furnace',
        kind: 'skirmish',
        biome: 3,
        rules: { ...LAST_FLIGHT, rosterAct: 2 },
        radio: [say('nyx_void', 'Buster, how long does he say it takes?')],
      },
      {
        name: 'Past the choir',
        kind: 'skirmish',
        biome: 4,
        rules: { ...LAST_FLIGHT, rosterAct: 3 },
        repairAfter: 25,
        radio: [say('buster_hound', "He says it isn't that sort of job.")],
      },
      {
        name: 'Back down, alone',
        kind: 'skirmish',
        biome: 4,
        rules: {
          waves: [[0, 0, 0]],
          wind: { sec: 45, parts: 9 },
          closingSky: { fromSec: 4, toSec: 40, share: 0.5, drain: 4 },
          twist: { name: 'The wind', rule: 'Stay below the cloud. Catch what falls.' },
        },
        radio: [
          say('nyx_void', "Then no. And that's you saying no too. Home, Buster. Loser buys."),
          say('buster_hound', "You go on. I've dropped my scarf."),
        ],
      },
    ],
    opening: say('nyx_void', 'Loser buys breakfast.'),
    cleared: [letterLine('letter_5')],
  },
  C12: {
    id: 'C12',
    title: 'The Long Watch',
    level: 'hard',
    from: "Today's log. It is your shift",
    twist: 'Five bosses, one spring. Beating a boss winds it back up.',
    goldGoal: 'Never let the spring run down.',
    plane: 'terrier',
    crews: {
      terrier: {
        relics: ['lucky_aviator_scarf'],
        modules: ['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'flak_canister'],
        bossHull: 0.8,
      },
      broadhead: {
        relics: ['riveted_cowling'],
        modules: ['heavy_brass', 'flak_canister', 'on_hit_trigger', 'armor_shredder', 'brass_nova'],
        bossHull: 0.78,
      },
      swift: {
        relics: ['slipstream_coil'],
        modules: ['deadeye_lens', 'arc_spark', 'on_crit_trigger', 'voltaic_choke', 'rail_slug'],
        bossHull: 0.42,
      },
      moth: {
        relics: ['alchemical_condenser'],
        modules: ['rapid_breech', 'alkahest_catalyst', 'vitriol_ampoule', 'on_hit_trigger', 'blight_wasp'],
        bossHull: 0.65,
      },
    },
    spring: { sec: 60, windSec: 42 },
    hull: 100,
    slots: 5,
    modules: ['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'flak_canister'],
    prep: 'crew',
    fights: [
      watchFight('boss_zeppelin', 'Baron von Whiskers', 4.4),
      watchFight('boss_arachne', 'Lady Arachne', 2),
      watchFight('boss_ignis', 'Ignis', 4.3),
      watchFight('boss_purrdition', 'Lord Purrdition', 4.4),
      {
        ...watchFight('boss_nyx_void', 'Arch-Baroness Nyx', 3),
        repairAfter: undefined,
        radio: [say('nyx_void', 'Shift change. Show me.')],
      },
    ],
    opening: say('odile_fairweather', 'Lullaby route, daily service. Your name is on the board.'),
    cleared: [
      say('buster_hound', 'Heard you from the kitchen. In tune and everything.', 'From Elm Street'),
    ],
  },
};

export function getFlightLog(id: string): FlightLog | undefined {
  return (FLIGHT_LOGS as Partial<Record<string, FlightLog>>)[id];
}
