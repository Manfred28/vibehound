/**
 * Flat Roguelike Enemy Scaling & Squad Fire-Token Budget (docs/ENEMY_RULES.md).
 *
 * Replaces exponential ARPG iLvl / Accuracy / Evasion formulas with a flat ~4x HP curve
 * across Acts 1-3 and flat readable enemy bullet damage (10-18 regular, 22-32 boss slam).
 */

export type EnemyAttackKind =
  | 'regular_shot'
  | 'heavy_shot'
  | 'sniper_shot'
  | 'bomber_shell'
  | 'elite_shot'
  | 'boss_spread'
  | 'boss_heavy'
  | 'boss_slam'
  | 'hazard_flak'
  | 'contact';

export interface ScaledEnemyAttack {
  damage: number;
  accuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
}

export type RarityRollSource =
  | 'regular'
  | 'elite'
  | 'miniboss'
  | 'boss'
  | 'treasure_cat'
  | 'bazaar';

export function normalizeAct(actOrLevel: number): 1 | 2 | 3 {
  if (actOrLevel <= 1) return 1;
  if (actOrLevel === 2) return 2;
  if (actOrLevel === 3) return 3;
  if (actOrLevel <= 12) return 1;
  if (actOrLevel <= 28) return 2;
  return 3;
}

/** Base enemy damage before Ascension. */
export function getScaledEnemyAttack(
  attackKind: EnemyAttackKind | string,
  actOrLevel: number,
  isElite = false
): ScaledEnemyAttack {
  const act = normalizeAct(actOrLevel);
  const eliteBonus = isElite ? 2 : 0;

  switch (attackKind) {
    case 'boss_slam': {
      const base = act === 1 ? 26 : act === 2 ? 29 : 32;
      return {
        damage: base,
        accuracy: 100,
        isHeavy: true,
        isBoss: true,
      };
    }
    case 'boss_heavy': {
      const base = act === 1 ? 22 : act === 2 ? 25 : 28;
      return {
        damage: base,
        accuracy: 100,
        isHeavy: true,
        isBoss: true,
      };
    }
    case 'boss_spread': {
      const base = act === 1 ? 14 : act === 2 ? 16 : 18;
      return {
        damage: base,
        accuracy: 100,
        isHeavy: false,
        isBoss: true,
      };
    }
    case 'hazard_flak': {
      const base = act === 1 ? 18 : act === 2 ? 22 : 25;
      return {
        damage: base,
        accuracy: 100,
        isHeavy: true,
        isBoss: false,
      };
    }
    case 'sniper_shot':
    case 'bomber_shell':
    case 'heavy_shot':
    case 'elite_shot': {
      const base = act === 1 ? 13 : act === 2 ? 15 : 18;
      return {
        damage: base + eliteBonus,
        accuracy: 100,
        isHeavy: false,
        isBoss: false,
      };
    }
    case 'contact': {
      const base = act === 1 ? 12 : act === 2 ? 15 : 17;
      return {
        damage: base + eliteBonus,
        accuracy: 100,
        isHeavy: false,
        isBoss: false,
      };
    }
    default: {
      const base = act === 1 ? 10 : act === 2 ? 13 : 15;
      return {
        damage: base + eliteBonus,
        accuracy: 100,
        isHeavy: false,
        isBoss: false,
      };
    }
  }
}

/**
 * Calibrated flat ~4x HP curve (~5x for bosses) across Acts 1-3 targeting 30-45s Skirmishes,
 * 45-65s Elites, and 60-95s Boss setpieces.
 */
export function getFlatEnemyHp(
  role: 'light' | 'medium' | 'heavy' | 'elite' | 'miniboss' | 'boss',
  act: 1 | 2 | 3
): number {
  const table: Record<typeof role, [number, number, number]> = {
    light: [75, 160, 290],
    medium: [110, 235, 420],
    heavy: [160, 335, 600],
    elite: [380, 780, 1450],
    miniboss: [1250, 3600, 7200],
    boss: [3500, 9400, 19000],
  };
  return table[role][act - 1];
}

const LIGHT_KINDS = new Set([
  'tabby_scout',
  'spider_skitter',
  'magma_lynx',
  'hell_imp',
  'void_sphynx',
  'eldritch_mawcat',
  'light_seraph_ragdoll',
  'vault_munchkin',
  'card_partner',
  'void_mite',
  'void_locust',
]);

const HEAVY_KINDS = new Set([
  'calico_bomber',
  'spider_weaver',
  'magma_tortie',
  'hell_gargoyle',
  'void_maine_coon',
  'void_eclipse',
  'light_bastion_shorthair',
  'vault_persian',
  'card_bouncer',
]);

export function getCanonicalEnemyHp(
  kind: string,
  actOrLevel: number,
  isElite = false,
  isMiniboss = false
): number {
  const act = normalizeAct(actOrLevel);
  if (kind.startsWith('boss_')) {
    return getFlatEnemyHp('boss', act);
  }
  if (kind === 'treasure_cat') {
    return Math.round(getFlatEnemyHp('elite', act) * 0.85);
  }
  if (kind === 'void_mite' || kind === 'void_locust') {
    return Math.round(getFlatEnemyHp('light', act) * 0.42);
  }
  if (isMiniboss) {
    return getFlatEnemyHp('miniboss', act);
  }
  if (isElite) {
    return getFlatEnemyHp('elite', act);
  }
  if (LIGHT_KINDS.has(kind)) {
    return getFlatEnemyHp('light', act);
  }
  if (HEAVY_KINDS.has(kind)) {
    return getFlatEnemyHp('heavy', act);
  }
  return getFlatEnemyHp('medium', act);
}

export function getCanonicalEnemyArmor(
  kind: string,
  actOrLevel: number,
  isElite = false,
  isMiniboss = false
): number {
  const act = normalizeAct(actOrLevel);
  const armored =
    HEAVY_KINDS.has(kind) ||
    kind === 'boss_zeppelin' ||
    kind === 'boss_ignis' ||
    kind === 'boss_vault_king' ||
    kind === 'boss_solarius_light';
  if (!armored && !isElite && !isMiniboss) return 0;
  const base = kind.startsWith('boss_') ? 180 : isMiniboss ? 120 : isElite ? 85 : 55;
  return Math.round(base * (act === 1 ? 1 : act === 2 ? 1.5 : 2.1));
}

export function getFlatArmorMitigation(armorValue: number, shredMult: number): number {
  if (armorValue <= 0) return 0;
  const effective = Math.max(0, armorValue * (1 - Math.min(0.85, shredMult)));
  return Math.min(0.3, effective / (effective + 75));
}

/**
 * Squad Fire-Token Budget (docs/ENEMY_RULES.md):
 * Only 2 regular enemies (Act 1) or 3 regular enemies (Act 2-3) fire aimed spreads simultaneously.
 */
export function getMaxConcurrentMobFireTokens(act: 1 | 2 | 3): number {
  return act === 1 ? 2 : 3;
}

export const ENEMY_ARMOR_INTACT_DR = 0.22;
export const ENEMY_ARMOR_BROKEN_DURATION = 4.0;
export const ENEMY_ARMOR_BROKEN_VULN = 0.25;
export const SWARM_TRIGGER_PROC_COEFF = 0.45;
export const SWARM_TRIGGER_ICD_SEC = 0.08;

export function isSwarmEnemyKind(kind: string): boolean {
  return kind === 'void_mite' || kind === 'void_locust';
}

export function getEnemyLevel(actOrDepth: number): number {
  return normalizeAct(actOrDepth);
}

export const ENEMY_DROP_RATES = {
  tabby_scout: 0.16,
  calico_bomber: 0.2,
  siamese_sniper: 0.18,
  spider_skitter: 0.16,
  spider_weaver: 0.2,
  spider_fang: 0.2,
  magma_lynx: 0.18,
  magma_tortie: 0.22,
  magma_caracal: 0.2,
  hell_imp: 0.18,
  hell_gargoyle: 0.22,
  hell_warlock: 0.22,
  void_sphynx: 0.2,
  void_maine_coon: 0.24,
  void_eclipse: 0.24,
  void_tuxedo: 0.22,
  eldritch_mawcat: 0.24,
  eldritch_ocular: 0.22,
  void_mite: 0.08,
  void_locust: 0.1,
  light_seraph_ragdoll: 0.2,
  light_bastion_shorthair: 0.24,
  light_oracle_birman: 0.22,
  vault_munchkin: 0.18,
  vault_persian: 0.22,
  vault_korat: 0.2,
  card_partner: 0.16,
  card_bouncer: 0.2,
  card_dealer: 0.18,
  elite: 0.55,
  miniboss_primary: 1.0,
  boss_primary: 1.0,
  boss_bonus: 0,
} as const;
