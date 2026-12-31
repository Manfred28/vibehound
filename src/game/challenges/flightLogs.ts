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
  /** Heard on the radio before the fight. */
  radio?: readonly SceneLine[];
  /** Whose sky is behind the fight. */
  biome?: 1 | 2 | 3 | 4;
  /** Empty Chamber: take one of these, or none, before the fight. */
  offers?: {
    squad: string;
    modules: readonly ModuleArchetypeId[];
    suits: ModuleArchetypeId;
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

/** The stages after the first: a full squad, quicker and harder than the first act's cats. */
const PRESSED: Partial<FlightRules> = {
  waves: [
    [4, 1, 1],
    [4, 1, 2],
    [4, 2, 2],
  ],
  enemyPace: 1.6,
  damageMult: 2,
};

/** The first stage shows the bounce; after that only a bounced shot really hurts. */
const PALE_SKY: Partial<FlightRules> = {
  bulletsReturn: true,
  maxEnemyBullets: 60,
  enemyHullMult: 0.62,
  twist: { name: 'Return to Sender', rule: 'Every bullet bounces once. Pale ones are on their way back.' },
};

const EDGES_ONLY: Partial<FlightRules> = {
  ...PALE_SKY,
  directShotMult: 0.5,
  twist: { name: 'Return to Sender', rule: 'Only shots that have bounced do full damage.' },
};

/** A six-slot barrel is far stronger than usual for Act 1, so the cats are tougher. */
const SORTING_FIGHT: Partial<FlightRules> = { enemyHullMult: 1.5, damageMult: 1.3, enemyPace: 1.3 };

const TABLE_TWIST = { name: "Calloway's Ante", rule: 'Win the duel and the table pays double.' };

const escortOf = (rule: string, hunters?: 'heavy' | 'elite'): Partial<FlightRules> => ({
  barge: { hull: 520, fullHull: 520, heal: 25, hunters },
  enemyHullMult: 1.1,
  damageMult: 1.3,
  twist: { name: 'Escort Duty', rule },
});

const expressOf = (rule: string, hitCost?: number): Partial<FlightRules> => ({
  enemyHullMult: 1,
  damageMult: 1.3,
  clock: { sec: 85, fullSec: 85, gainCap: 15, hitCost },
  twist: { name: 'Express Delivery', rule },
});

const deadStickOf = (rule: string, throughSec?: number): Partial<FlightRules> => ({
  enemyHullMult: 0.9,
  damageMult: 1.3,
  engine: { sec: throughSec ? 1.1 : 1.6, rate: 1.6, throughSec },
  critRollSec: 0.3,
  twist: { name: 'Engine Trouble', rule },
});

const beatOf = (rule: string, pattern: readonly number[], shots: number): Partial<FlightRules> => ({
  rosterAct: 3,
  enemyHullMult: 1.35,
  damageMult: 3,
  beat: { pattern, bellSec: 0.4, shots },
  twist: { name: 'Keeping Time', rule },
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
  enemyHullMult: 1,
  enemyPace: 1.6,
  damageMult: 2,
  twist: { name: 'Empty Chamber', rule: 'Every empty slot makes the gun faster.' },
};

const LAST_FLIGHT: Partial<FlightRules> = {
  closingSky: { fromSec: 10, toSec: 35, share: 0.4, drain: 4 },
  waves: [
    [4, 1, 2],
    [4, 2, 2],
    [5, 2, 3],
  ],
  damageMult: 3.6,
  enemyHullMult: 2.25,
  enemyPace: 1.7,
  wingmate: {},
  twist: { name: "Buster's Last Flight", rule: 'Stay below the cloud.' },
};

const LONG_WATCH: Partial<FlightRules> = {
  spring: { sec: 60, fullSec: 60 },
  damageMult: 2.6,
  twist: { name: 'The Long Watch', rule: 'When the spring runs down, everything speeds up.' },
};

const watchFight = (kind: BossKindId, name: string, hullMult: number): PlannedFight => ({
  name,
  kind: 'boss',
  boss: { kind, name, hullMult },
  rules: LONG_WATCH,
});

export const FLIGHT_LOGS: Record<FlightLogId, FlightLog> = {
  C10: {
    id: 'C10',
    title: 'The Sorting Room',
    level: 'easy',
    from: "Odile's training book",
    twist: 'Sort the barrel before every stage. The rule changes each time.',
    goldGoal: 'Fill every usable slot, with every module working, in all three stages.',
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
      { name: 'Jammed slot', kind: 'skirmish', sorting: 'jammed', rules: SORTING_FIGHT },
      { name: 'Right to left', kind: 'skirmish', sorting: 'reversed', rules: SORTING_FIGHT },
      { name: 'Welded pair', kind: 'elite', sorting: 'welded', rules: { ...SORTING_FIGHT, enemyHullMult: 1 } },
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
      {
        name: 'Off the walls',
        kind: 'skirmish',
        rules: { ...EDGES_ONLY, ...PRESSED, enemyPace: 1.2, damageMult: 1.5, enemyHullMult: 0.42 },
        radio: [say('barnaby', 'The wind’s throwing everything back at us. Watch out behind you!')],
      },
      {
        name: 'Baron von Whiskers',
        kind: 'boss',
        boss: { kind: 'boss_zeppelin', name: 'Baron von Whiskers', hullMult: 0.36 },
        rules: { ...EDGES_ONLY, damageMult: 1.5, skipEveryBossShell: 4 },
        radio: [say('baron_whiskers', 'Undelivered post, terrier? Let the wind settle the postage!')],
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
      radio: [
        say(
          'rook_calloway',
          [
            'Small blind, kid. Let’s see how you read a crooked table.',
            'Still sitting? Your uncle had the same deadpan when the pot doubled.',
            'All in, pup. Beat me clean and I’ll tell you why I tore up my own badge.',
          ][i]
        ),
      ],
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
    goldGoal: 'Bring the barge in with more than 150 hull.',
    plane: 'broadhead',
    bargeHull: 520,
    hull: 120,
    slots: 4,
    modules: ['heavy_brass', 'flak_canister', 'on_hit_trigger', 'brass_nova'],
    prep: 'none',
    fights: [
      {
        name: 'From the front',
        kind: 'skirmish',
        rules: { ...escortOf('Lose the barge and the flight is over.'), waves: SHORT, edges: ['top'] },
      },
      {
        name: 'Both flanks',
        kind: 'skirmish',
        rules: {
          ...escortOf('The heavies only shoot at the barge. Drop them first.', 'heavy'),
          waves: [[2, 2, 0], [2, 2, 1], [2, 3, 0]],
          enemyPace: 1.4,
          edges: ['left', 'right'],
        },
        radio: [say('sgt_bruiser', 'Big ones on both sides. Don’t chase ’em. Stay between them and the barge.')],
      },
      {
        name: 'Ace squadron',
        kind: 'elite',
        rules: escortOf('The aces only shoot at the barge. Get in the way.', 'elite'),
        radio: [say('sgt_bruiser', 'Aces, coming out of the clouds! Hold on. Every mailbag gets home tonight.')],
      },
    ],
    opening: {
      speaker: 'sgt_bruiser',
      text: 'Stay on the barge. Whatever you see out there, stay on the barge.',
    },
    cleared: [
      say('sgt_bruiser', "That's the whole job. I only got it wrong the once."),
      say('sgt_bruiser', 'Brought them all in this time. Every one.'),
      { speaker: null, text: 'He paints the number on the nose of his plane.' },
    ],
  },
  C2: {
    id: 'C2',
    title: 'Express Delivery',
    level: 'easy',
    from: "Pippa's first solo, 1929",
    twist: 'Beat the clock. Every bullet you roll through gives a second back.',
    goldGoal: 'Finish with 15 seconds left.',
    plane: 'swift',
    relics: ['slipstream_coil'],
    handling: { dashCharges: 3, dashCooldownSec: 0.6 },
    clockSec: 85,
    hull: 60,
    slots: 4,
    modules: ['deadeye_lens', 'arc_spark', 'on_crit_trigger', 'ball_lightning'],
    prep: 'none',
    fights: [
      { name: 'First street', kind: 'skirmish', rules: expressOf('Roll through bullets to win back time.') },
      { name: 'Rush hour', kind: 'skirmish', rules: { ...expressOf('Every hit you take costs three seconds.', 3), ...PRESSED, enemyHullMult: 0.75 } },
      { name: 'Ace squadron', kind: 'elite', rules: { ...expressOf('Every hit you take costs three seconds.', 3), enemyPace: 1.5 } },
    ],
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
    title: 'Engine Trouble',
    level: 'easy',
    from: "Barnaby's own log, the winter after Buster left",
    twist: 'The engine is dying. Your guns only fire for a moment after each roll.',
    goldGoal: 'Keep the guns silent for less than 45% of the fighting.',
    plane: 'terrier',
    relics: ['spring_loaded_breech'],
    handling: { dashCooldownSec: 2.8 },
    hull: 120,
    slots: 4,
    modules: ['deadeye_lens', 'rivet_bolt', 'on_kill_trigger', 'brass_nova'],
    prep: 'none',
    fights: [
      { name: 'Cough', kind: 'skirmish', rules: { ...deadStickOf('Roll to wake the guns.'), waves: SHORT } },
      {
        name: 'Choke',
        kind: 'skirmish',
        rules: {
          ...deadStickOf('Roll through a bullet and the guns stay up twice as long.', 2.4),
          ...PRESSED,
          enemyHullMult: 0.6,
        },
        radio: [say('barnaby', 'Engine’s cutting out again. Keep rolling. Just keep her going.')],
      },
      {
        name: 'Ace squadron',
        kind: 'elite',
        rules: {
          ...deadStickOf('Roll through a bullet and the guns stay up twice as long.', 2.4),
          enemyHullMult: 0.6,
          enemyPace: 1.4,
        },
        radio: [say('barnaby', 'Come on, old girl. One more climb and we’re back over the Post roof.')],
      },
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
    goldGoal: 'Roll through 15 bullets.',
    plane: 'terrier',
    hull: 100,
    slots: 4,
    modules: ['burst_clock', 'rivet_bolt', 'on_hit_trigger', 'flak_canister'],
    prep: 'none',
    fights: [
      {
        name: 'First movement',
        kind: 'skirmish',
        rules: { ...beatOf('They fire together. Roll when the ring closes.', [1.6], 4), waves: SHORT },
      },
      {
        name: 'Second movement',
        kind: 'skirmish',
        rules: beatOf('Four slow beats, then four fast ones.', [1.6, 1.6, 1.6, 1.6, 1.1, 1.1, 1.1, 1.1], 6),
      },
      {
        name: 'Finale',
        kind: 'elite',
        rules: beatOf('A long beat, then a short one.', [1.5, 0.9], 8),
      },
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
    goldGoal: "Freeze over four of Purrdition's attacks.",
    plane: 'terrier',
    hull: 100,
    slots: 4,
    modules: ['rapid_breech', 'hoarfrost_needle', 'on_shatter_trigger', 'glacial_pincer'],
    prep: 'none',
    fights: [
      { name: 'First frost', kind: 'skirmish', rules: { ...COLD_FRONT, waves: SHORT } },
      {
        name: 'Thaw',
        kind: 'skirmish',
        rules: {
          ...COLD_FRONT,
          ...PRESSED,
          front: { speed: 2, gustSec: 7 },
          twist: { name: 'Cold Front', rule: 'A warm gust empties every bar. Fill them again.' },
        },
      },
      {
        name: 'Lord Purrdition',
        kind: 'boss',
        boss: { kind: 'boss_purrdition', name: 'Lord Purrdition', hullMult: 3.8 },
        rules: {
          ...COLD_FRONT,
          damageMult: 2.5,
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
      {
        name: 'Second sample',
        kind: 'skirmish',
        rules: {
          ...PLATED,
          ...PRESSED,
          plate: { stacks: 5, regrowSec: 3 },
          enemyHullMult: 1.1,
          damageMult: 3,
          twist: { name: 'Bad Chemistry', rule: 'An open plate grows back in three seconds.' },
        },
        radio: [say('dr_mottle', 'Curious. The hole closes again in three seconds. Keep the acid coming.')],
      },
      {
        name: 'Ignis',
        kind: 'boss',
        boss: { kind: 'boss_ignis', name: 'Ignis', hullMult: 1.8 },
        rules: {
          ...PLATED,
          damageMult: 1.9,
          enemyPace: 1.5,
          twist: { name: 'Bad Chemistry', rule: 'Three plates. A new one is sealed for ten seconds.' },
        },
        radio: [say('dr_mottle', 'The Baroness told me this was scrap. Scrap does not hum.')],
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
    goldGoal: 'Finish the last stage with 40 hull or more.',
    plane: 'broadhead',
    emptySlotRate: 0.18,
    hull: 120,
    slots: 8,
    modules: ['heavy_brass', 'rail_slug'],
    prep: 'offers',
    fights: [
      {
        name: 'Scouts',
        kind: 'skirmish',
        rules: { ...EMPTY_CHAMBER, waves: [[4, 0, 0], [5, 0, 0], [4, 1, 0]] },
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
        name: 'The Vault King',
        kind: 'boss',
        boss: { kind: 'boss_vault_king', name: 'The Vault King', hullMult: 1.06 },
        rules: { ...EMPTY_CHAMBER, damageMult: 1.45, enemyPace: 1.1 },
        offers: {
          squad: 'The Vault King, in plate',
          modules: ['armor_shredder', 'homing_vane', 'clockwork_mine'],
          suits: 'armor_shredder',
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
        radio: [say('buster_hound', "There's somebody down there. He's waving.")],
      },
      {
        name: 'Past the choir',
        kind: 'skirmish',
        biome: 4,
        rules: { ...LAST_FLIGHT, rosterAct: 3 },
        radio: [
          say('nyx_void', 'Buster, how long does he say it takes?'),
          say('buster_hound', "He says it isn't that sort of job."),
        ],
      },
      {
        name: 'Back down, alone',
        kind: 'skirmish',
        biome: 4,
        rules: {
          waves: [[0, 0, 0]],
          wind: { sec: 45, parts: 9 },
          // She has said so on the briefing page. Now she turns for home, sure of him.
          wingmate: { leavesAfterSec: 3 },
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
        bossHull: 0.82,
      },
      dachshund: {
        relics: ['twin_mainspring'],
        modules: ['homing_vane', 'gravity_vortex', 'on_hit_trigger', 'twin_barrel', 'clockwork_mine'],
        bossHull: 0.42,
      },
    },
    spring: { sec: 60, windSec: 42 },
    hull: 100,
    slots: 5,
    modules: ['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'flak_canister'],
    prep: 'crew',
    fights: [
      {
        ...watchFight('boss_zeppelin', 'Baron von Whiskers', 4.4),
        radio: [say('baron_whiskers', 'An inspection, Hound! Show me how you fly!')],
      },
      {
        ...watchFight('boss_arachne', 'Lady Arachne', 2),
        radio: [say('arachne', 'Even my webs hum along with the tune now. Mind them on your way through, dear.')],
      },
      {
        ...watchFight('boss_ignis', 'Ignis', 4.3),
        radio: [say('ignis', 'All my fires are lit! Let’s see if you can keep the beat!')],
      },
      {
        ...watchFight('boss_purrdition', 'Lord Purrdition', 4.4),
        radio: [say('purrdition', 'Keep in time, pilot! The choir hears every mistake!')],
      },
      {
        ...watchFight('boss_nyx_void', 'Arch-Baroness Nyx', 3),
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
