/**
 * Ascension, shown to players as Altitude: what each rank changes (docs/META_RULES.md). Ranks add up.
 * In the story every rank is the Lullaby slipping a little further.
 */
import type { EnemyKind } from './engineState';
import type { AscensionLevel } from './types';

export const SOLAR_CROWN_ASCENSIONS: Record<AscensionLevel, { title: string; summary: string }> = {
  0: { title: 'Clear Sky', summary: 'The sky as it should be.' },
  1: { title: 'Restless Sky', summary: 'Strays from another region join every squad.' },
  2: {
    title: 'Loose Parts',
    summary: 'Aces carry a stray relic: a shield, or a burst when they fall. Bosses give back 25% Hull, not 40%.',
  },
  3: {
    title: 'Bad Weather',
    summary: 'One skirmish per act has flak or crosswind. Every hit costs 2 more Hull. Cats arrive behind a brief shield.',
  },
  4: {
    title: 'Short Supply',
    summary: 'Bazaar prices are up 15%, hangars repair 30% less, and the spare ones are shut. The parts went to the cats: they have 12% more Hull.',
  },
  5: {
    title: 'The Music Stops',
    summary: 'Every boss has one more attack at the end. Every hit costs 4 more Hull. Later squads bring an extra scout.',
  },
  6: {
    title: 'New Tricks',
    summary: 'Every cat below a boss has learned one more attack, and late squads arrive tougher and in force.',
  },
};

export const TOP_ASCENSION: AscensionLevel = 6;

/**
 * Chill Mode: harsher cap on enemy bullets in flight, slightly lower enemy fire rate,
 * and slightly easier bosses. Always flies at Altitude 0 and never unlocks higher Altitudes.
 */
export const CHILL_MODE_RULES = {
  /** Maximum active enemy bullets allowed on screen at once. */
  maxEnemyBullets: 45,
  /** Non-boss enemy shot cooldown multiplier (25% longer cooldown = 20% lower fire rate). */
  enemyFireCooldownMult: 1.25,
  /** Boss hull multiplier (15% less hull). */
  bossHullMult: 0.85,
  /** Boss movement and attack rhythm multiplier (12% calmer). */
  bossPaceMult: 0.88,
  /** Leaves out every n-th boss shell for wider gaps. */
  skipEveryBossShell: 5,
} as const;

/** Flat damage added once per hit in `damagePlayer`, so no attack can miss or double it. */
export function getAscensionDamageBonus(rank: AscensionLevel): number {
  return rank >= 5 ? 4 : rank >= 3 ? 2 : 0;
}

/** Share of max hull given back after an Act 1 or 2 boss. */
export function getBossRecovery(rank: AscensionLevel): number {
  return rank >= 2 ? 0.25 : 0.4;
}

export function getBazaarMarkup(rank: AscensionLevel): number {
  return rank >= 4 ? 1.15 : 1;
}

/** Share of the usual hangar repair. */
export function getHangarSupply(rank: AscensionLevel): number {
  return rank >= 4 ? 0.7 : 1;
}

/**
 * Rank 4: hull of every enemy, bosses too. Supply alone never cost the test pilot a win,
 * even with repairs halved, so the rank also has to bite inside the fights.
 */
export function getEnemyHullMult(rank: AscensionLevel): number {
  return rank >= 4 ? 1.12 : 1;
}

export interface SquadRules {
  /** While <= 3 cats are alive or announced, call the next queued cat after 0.15 s. */
  earlySpawn: boolean;
  /** Arrival ward duration (seconds) for regular cats and elites. */
  wardSec: number;
  /** Extra light cats added per wave (skipped for bosses, duels, flight logs, armored_escort). */
  extraLightCats: number;
  /** Total hull multiplier for squad enemies (bosses still use `getEnemyHullMult`). */
  squadHullMult: number;
}

/**
 * Squad pacing and resilience ladder by Altitude (Acts 2 and 3 only; Act 1 never changes).
 * Flight logs and rival ace duels never use this ladder.
 */
export function getSquadRules(rank: AscensionLevel, act: 1 | 2 | 3): SquadRules {
  const baseHull = getEnemyHullMult(rank);
  if (act === 1) {
    return {
      earlySpawn: false,
      wardSec: 0,
      extraLightCats: 0,
      squadHullMult: baseHull,
    };
  }
  const wardSec = rank >= 6 ? 1.2 : rank >= 5 ? 1.0 : rank >= 3 ? 0.8 : 0;
  const extraLightCats = rank >= 6 ? 2 : rank >= 5 ? 1 : 0;
  const squadHullMult = rank >= 6 ? 1.25 : baseHull;
  return {
    earlySpawn: true,
    wardSec,
    extraLightCats,
    squadHullMult,
  };
}

/** Extra hull a skirmish may cost with a new stray, from `npm run stray-lab` (docs/ENEMY_RULES.md, rule 8). */
export const MAX_STRAY_HULL_COST = 2.5;

/**
 * Rank 1: who may stray into each act. The map rolls one of them for every fight, among the cats
 * of bosses the player has beaten (`getStrayPool`). Picked by the hull they cost: decision 0062.
 */
export const STRAYS: Record<1 | 2 | 3, readonly EnemyKind[]> = {
  1: [
    'spider_skitter', 'magma_lynx', 'hell_imp', 'hell_warlock', 'magma_tortie', 'spider_weaver',
    'light_seraph_ragdoll', 'eldritch_ocular', 'void_sphynx', 'vault_munchkin',
    'card_partner', 'card_dealer',
  ],
  2: [
    'siamese_sniper', 'hell_warlock', 'eldritch_ocular', 'light_oracle_birman', 'spider_skitter',
    'spider_weaver', 'void_maine_coon', 'hell_gargoyle', 'void_sphynx', 'tabby_scout',
    'vault_munchkin', 'vault_persian', 'card_partner', 'card_dealer',
  ],
  3: [
    'hell_gargoyle', 'calico_bomber', 'spider_weaver', 'magma_tortie', 'void_maine_coon',
    'siamese_sniper', 'hell_warlock', 'card_partner', 'card_dealer',
  ],
};

/**
 * Measured and left out: they cost too much hull as strays. Every regular cat is here, in `STRAYS`,
 * or one of the act's usual cats (tested), so a new cat cannot be forgotten.
 */
export const TOO_HARD_STRAYS: Record<1 | 2 | 3, readonly EnemyKind[]> = {
  1: [
    'vault_persian', 'vault_korat', 'eldritch_mawcat', 'light_oracle_birman', 'magma_caracal',
    'void_maine_coon', 'hell_gargoyle', 'light_bastion_shorthair', 'spider_fang', 'card_bouncer',
    // Placeholder until `npm run stray-lab` has judged them.
    'void_eclipse', 'void_tuxedo',
  ],
  2: [
    'vault_korat', 'light_seraph_ragdoll', 'hell_imp', 'eldritch_mawcat', 'calico_bomber',
    'light_bastion_shorthair', 'spider_fang', 'card_bouncer',
    // Placeholder until `npm run stray-lab` has judged them.
    'void_eclipse', 'void_tuxedo',
  ],
  3: [
    'light_seraph_ragdoll', 'vault_persian', 'vault_munchkin', 'spider_skitter', 'eldritch_ocular',
    'hell_imp', 'vault_korat', 'magma_caracal', 'magma_lynx', 'tabby_scout', 'eldritch_mawcat',
    'spider_fang', 'card_bouncer',
    // Placeholder until `npm run stray-lab` has judged them.
    'light_bastion_shorthair', 'light_oracle_birman',
  ],
};
