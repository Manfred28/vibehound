/**
 * Pure, import-free enemy metadata (Brief 05 / R1). Lives outside `enemyRegistry` so that
 * progression, radio chatter, bounties and combat code can ask "is this a boss?" or
 * "what is this boss called?" without importing every archetype handler (import cycles).
 *
 * When adding a boss: add it to BOSS_KINDS and BOSS_DISPLAY_NAMES, set `isBoss: true` on its
 * handler, and the registry test (`enemyMeta.test.ts`) keeps the two in sync.
 */
import type { EnemyKind } from '../engineState';
import type { ScenarioId } from '../moduleRoles';

export const BOSS_KINDS = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
  'boss_maw_leviathan',
  'boss_solarius_light',
  'boss_vault_king',
  'boss_rook',
] as const satisfies readonly EnemyKind[];

export type BossKind = (typeof BOSS_KINDS)[number];

const BOSS_KIND_SET: ReadonlySet<EnemyKind> = new Set<EnemyKind>(BOSS_KINDS);

/** True for the 8 true bosses (Act bosses, Nyx, Charybdis, Solarius, Bullion). Not minibosses. */
export function isBossKind(kind: EnemyKind): kind is BossKind {
  return BOSS_KIND_SET.has(kind);
}

/** Canonical display names (Solarius's aspect is applied by callers). */
export const BOSS_DISPLAY_NAMES: Record<BossKind, string> = {
  boss_zeppelin: 'Baron von Whiskers',
  boss_arachne: 'Lady Arachne',
  boss_ignis: 'Ignis von Vulcan',
  boss_purrdition: 'Lord Purrdition',
  boss_nyx_void: 'Arch-Baroness Nyx',
  boss_maw_leviathan: 'Charybdis, the Maw',
  boss_solarius_light: 'Arch-Seraph Solarius',
  boss_vault_king: 'The Vault King',
  boss_rook: 'Rook Calloway',
};

/**
 * Default encounter-axis threat tags per enemy archetype (ORDNANCE_EXPANSION_PLAN §2.4).
 * Consumed by `getStageThreatProfile(stage)` to surface incoming stage questions.
 */
export const ENEMY_THREAT_TAGS: Record<EnemyKind, readonly ScenarioId[]> = {
  // Act 1 — Twilight Airspace
  tabby_scout: ['pack_front'],
  calico_bomber: ['pack_front', 'bullet_hell'],
  siamese_sniper: ['snipers'],
  // Act 2 — Cinder Caverns
  spider_skitter: ['divers'],
  spider_weaver: ['pack_front', 'ring_360'],
  spider_fang: ['divers', 'snipers'],
  // Act 3 — Molten Core
  magma_lynx: ['divers', 'armored'],
  magma_tortie: ['armored', 'pack_front'],
  magma_caracal: ['snipers', 'armored'],
  // Act 4 — Ashen Sanctum
  hell_imp: ['ring_360', 'pack_front'],
  hell_gargoyle: ['divers', 'armored'],
  hell_warlock: ['snipers', 'bullet_hell'],
  // Endless Dark
  void_sphynx: ['ring_360', 'divers'],
  void_maine_coon: ['armored', 'bullet_hell'],
  void_eclipse: ['armored', 'pack_front'],
  void_tuxedo: ['ring_360', 'snipers'],
  eldritch_mawcat: ['divers', 'pack_front'],
  eldritch_ocular: ['snipers', 'bullet_hell'],
  void_mite: ['divers', 'ring_360'],
  void_locust: ['ring_360', 'pack_front'],
  // Eternal Light
  light_seraph_ragdoll: ['bullet_hell', 'snipers'],
  light_bastion_shorthair: ['armored', 'pack_front'],
  light_oracle_birman: ['bullet_hell', 'ring_360'],
  // The Treasury
  vault_munchkin: ['pack_front'],
  vault_persian: ['armored', 'bullet_hell'],
  vault_korat: ['snipers'],
  // The Back Room (Rook's Pack)
  card_partner: ['pack_front'],
  card_bouncer: ['armored', 'pack_front'],
  card_dealer: ['snipers'],
  // Special / Loot
  treasure_cat: ['boss'],
  // Bosses
  boss_zeppelin: ['boss', 'bullet_hell'],
  boss_arachne: ['boss', 'boss_adds'],
  boss_ignis: ['boss', 'armored'],
  boss_purrdition: ['boss', 'bullet_hell'],
  boss_nyx_void: ['boss', 'boss_adds', 'bullet_hell'],
  boss_maw_leviathan: ['boss', 'boss_adds', 'armored'],
  boss_solarius_light: ['boss', 'bullet_hell'],
  boss_vault_king: ['boss', 'armored'],
  boss_rook: ['boss', 'divers'],
};

export function getEnemyThreatTags(kind: EnemyKind): readonly ScenarioId[] {
  return ENEMY_THREAT_TAGS[kind];
}
