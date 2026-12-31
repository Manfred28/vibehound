/**
 * Canonical Winghound Roguelike Types (docs/FLIGHT_RULES.md, docs/ORDNANCE_RULES.md,
 * docs/UPGRADE_RULES.md, docs/RELIC_RULES.md, docs/MAP_ECONOMY_RULES.md).
 */

import type { FlightState } from './challenges/flight';
import type { EnemyKind } from './engineState';

export type ModuleKind = 'projectile' | 'modifier' | 'multicast' | 'trigger';

export type ProjectileModuleId =
  | 'rivet_bolt'
  | 'flak_canister'
  | 'arc_spark'
  | 'homing_wasp'
  | 'incendiary_flare'
  | 'napalm_canister'
  | 'sawtooth_disc'
  | 'rail_slug'
  | 'brass_nova'
  | 'prism_beam'
  | 'clockwork_mine'
  | 'gravity_vortex'
  | 'siren_torpedo'
  | 'chaff_canister'
  | 'ball_lightning'
  | 'hoarfrost_needle'
  | 'cryo_spire'
  | 'glacial_pincer'
  | 'vitriol_ampoule'
  | 'blight_wasp'
  | 'big_mine'
  | 'queen_wasp';

export type LegacyProjectileType =
  | 'rivet'
  | 'flak'
  | 'flare'
  | 'arc'
  | 'sawtooth'
  | 'napalm'
  | 'glaive'
  | 'mine'
  | 'vortex'
  | 'mortar'
  | 'soul_lance'
  | 'beam'
  | 'orbital'
  | 'siren'
  | 'chaff'
  | 'hoarfrost'
  | 'cryo_spire'
  | 'vitriol'
  | 'caustic_bellows'
  | 'rocket'
  | 'pierce'
  | 'nova';

export type ProjectileArchetype = ProjectileModuleId | LegacyProjectileType;

export type ModifierArchetype =
  | 'heavy_brass'
  | 'rapid_breech'
  | 'deadeye_lens'
  | 'pierce_choke'
  | 'ricochet_fins'
  | 'homing_vane'
  | 'thermal_overpressure'
  | 'armor_shredder'
  | 'voltaic_choke'
  | 'cryo_choke'
  | 'alkahest_catalyst'
  | 'orbit_gimbal'
  | 'boomerang_vane'
  | 'counterweight'
  | 'y_pipe'
  | 'hand_me_down'
  | 'funnel'
  | 'crossfeed'
  | 'chain_letter'
  | 'alternator'
  | 'slow_burn'
  | 'copy_press'
  | 'open_circuit';

export type MulticastArchetype =
  | 'twin_barrel'
  | 'tri_fan'
  | 'ring_volley'
  | 'burst_clock';

export type TriggerArchetype =
  | 'on_hit_trigger'
  | 'on_kill_trigger'
  | 'on_crit_trigger'
  | 'on_bounce_trigger'
  | 'on_expire_trigger'
  | 'on_shatter_trigger'
  | 'in_flight_trigger';

export type ModuleArchetypeId =
  | ProjectileModuleId
  | ModifierArchetype
  | MulticastArchetype
  | TriggerArchetype;

export type ModuleTag =
  | 'fire_enabler'
  | 'fire_payoff'
  | 'frost_enabler'
  | 'frost_payoff'
  | 'lightning_enabler'
  | 'acid_enabler'
  | 'acid_payoff'
  | 'crit_synergy'
  | 'bounce_synergy'
  | 'zone_control';

export type TriggerType =
  | 'on_hit'
  | 'on_kill'
  | 'on_crit'
  | 'on_bounce'
  | 'on_expire'
  | 'on_shatter'
  | 'in_flight'
  /** Not a trigger module: the link Orbit Gimbal makes between two guns. */
  | 'orbit';

export type LegacyTriggerEvent =
  | 'onHit'
  | 'onKill'
  | 'onCrit'
  | 'onBounce'
  | 'onTimer'
  | 'onExpire'
  | 'onShatter'
  | 'onFlight'
  | 'onLaunch';

export interface ModuleBlueprint {
  id: ModuleArchetypeId;
  kind: ModuleKind;
  name: string;
  shortLabel: string;
  accentColor: string;
  tags: readonly ModuleTag[];
  /** Bazaar base price in Brass Scrip */
  price: number;
  baseSummary: string;
  upgradedSummary: string;

  // Projectile fields
  baseDamage?: number;
  upgradedDamage?: number;
  fireIntervalSec?: number;
  upgradedFireIntervalSec?: number;
  speed?: number;
  lifetime?: number;
  radius?: number;
  pelletCount?: number;
  upgradedPelletCount?: number;
  spreadDeg?: number;
  basePierce?: number;
  upgradedPierce?: number;
  baseBounces?: number;
  upgradedBounces?: number;
  baseCritChance?: number;
  upgradedCritChance?: number;
  homingTurnRate?: number;
  isBeam?: boolean;
  /** How many burns of this gun add up on one foe (default 1). */
  burnStackMax?: number;
  upgradedBurnStackMax?: number;
  /** The same for acid, once the foe holds full Acid stacks. */
  acidStackMax?: number;
  upgradedAcidStackMax?: number;
  isZone?: boolean;
  isMine?: boolean;
  isVortex?: boolean;
  isChaff?: boolean;
  isSiren?: boolean;
  isBallLightning?: boolean;
  isPincer?: boolean;
  isSpire?: boolean;
  appliesIgnite?: boolean;
  appliesRime?: number;
  upgradedRime?: number;
  appliesAcid?: number;
  upgradedAcid?: number;
  appliesCharge?: boolean;
  chainTargets?: number;
  upgradedChainTargets?: number;

  // Modifier / Multicast fields
  damageMult?: number;
  upgradedDamageMult?: number;
  fireRateMult?: number;
  upgradedFireRateMult?: number;
  extraProjectiles?: number;
  upgradedExtraProjectiles?: number;
  extraPierce?: number;
  upgradedExtraPierce?: number;
  extraBounces?: number;
  upgradedExtraBounces?: number;
  critChanceBonus?: number;
  upgradedCritChanceBonus?: number;
  critMultBonus?: number;
  upgradedCritMultBonus?: number;
  homingBonus?: number;
  upgradedHomingBonus?: number;
  armorShredBonus?: number;
  upgradedArmorShredBonus?: number;
  spreadDegDelta?: number;
  ringVolley?: boolean;
  burstRepeats?: number;
  upgradedBurstRepeats?: number;
  bonusVsBurning?: number;
  upgradedBonusVsBurning?: number;
  bonusVsAcid?: number;
  upgradedBonusVsAcid?: number;

  // Trigger fields
  triggerType?: TriggerType;
  /** The next gun's shots circle the plane, or the shot of the gun before it. */
  orbits?: boolean;
  /** Times the next gun's shots turn around. */
  boomerangTurns?: number;
  upgradedBoomerangTurns?: number;
  triggerPowerMult?: number;
  upgradedTriggerPowerMult?: number;
  /** True for link cards that sit in the gap between two guns (Phase 5). */
  link?: boolean;
  /** Rare module: never in normal crates/rerolls/Bazaar; offered at Ace Elites & Act 1–2 Bosses. */
  rare?: boolean;
}

export interface ModuleItem {
  uid: string;
  archetypeId: ModuleArchetypeId;
  kind: ModuleKind;
  name: string;
  shortLabel: string;
  accentColor: string;
  tags: readonly ModuleTag[];
  /** Strictly two states: Base (false) or + (true). Zero iLvl / 4-tier rarities. */
  upgraded: boolean;
  summary: string;
  price: number;
  /** Marked true on the recommended card of a rerolled crate. */
  fitsBuild?: boolean;
}

export type SlotEnchantmentId =
  | 'overbored_rifling'
  | 'frictionless_relay'
  | 'hair_trigger_pin'
  | 'phosphor_sleeve'
  | 'twin_pin_clamp'
  | 'stabilizer_fins';

export interface SlotEnchantment {
  id: SlotEnchantmentId;
  name: string;
  shortTag: string;
  description: string;
  accentColor: string;
}

export type AirframeTweakId =
  | 'reinforced_bulkhead'
  | 'trimmed_ailerons'
  | 'tightened_choke'
  | 'extra_wing_clamp';

export type FieldTuneUp =
  | ({ kind: 'slot_enchant' } & SlotEnchantment)
  | {
      kind: 'airframe_tweak';
      id: AirframeTweakId;
      name: string;
      shortTag: string;
      description: string;
      accentColor: string;
    };

export type RetrofitId =
  | 'looping_feed'
  | 'twin_breech_split'
  | 'welded_free_relay'
  | 'overclocked_barrel'
  | 'capacitor_breech'
  | 'echo_breech'
  | 'master_chamber'
  | 'wing_guns'
  | 'tail_gun'
  | 'long_breech'
  | 'full_salvo'
  | 'forked_trigger'
  | 'clockwork_wingman'
  | 'sympathetic_breech'
  | 'two_way_manifold'
  | 'wing_rack'
  | 'prismatic_chamber'
  | 'double_stamped'
  | 'roll_dump'
  | 'pinball_breech';

export interface AirframeRetrofitDef {
  id: RetrofitId;
  name: string;
  shortTag: string;
  description: string;
  accentColor: string;
  /** True when fitted onto a specific barrel chamber (gold collar). */
  slotBased?: boolean;
}

export type StarterPlaneId = 'terrier' | 'broadhead' | 'swift' | 'moth' | 'dachshund';

export interface StarterPlaneDef {
  id: StarterPlaneId;
  name: string;
  pilotName: string;
  tagline: string;
  accentColor: string;
  maxHull: number;
  speedMult: number;
  dashCharges: number;
  dashCooldownSec: number;
  heavyRoll: boolean;
  startingModules: [ModuleArchetypeId, ModuleArchetypeId];
  starterRelicId: RelicId;
  unlockRequirementText?: string;
}

export type RelicBucket =
  | 'starter'
  | 'barrel_roll'
  | 'barrel_order'
  | 'elemental_crit'
  | 'sustain'
  | 'map_economy'
  | 'boss';

export type RelicId =
  // Starter Relics (5)
  | 'lucky_aviator_scarf'
  | 'riveted_cowling'
  | 'slipstream_coil'
  | 'alchemical_condenser'
  | 'twin_mainspring'
  // Barrel-Roll & Mobility (5)
  | 'afterburn_trail'
  | 'slipstream_spark'
  | 'aerobatic_reserve'
  | 'gyro_stabilizer'
  | 'windshear_magnet'
  // Barrel Order & Trigger Benders (8)
  | 'hairpin_capacitor'
  | 'shrapnel_fuse'
  | 'palindrome_feed'
  | 'lone_wolf'
  | 'first_strike_primer'
  | 'brass_metronome'
  | 'deadeye_hover'
  | 'split_manifold'
  | 'spring_loaded_breech'
  // Elemental & Crit (6)
  | 'thermal_shock'
  | 'conductive_coupling'
  | 'cryo_prism'
  | 'volatile_primer'
  | 'static_siphon'
  | 'acid_reservoir'
  // Sustain & Brotato Survivability (6)
  | 'salvage_rivets'
  | 'brass_bulkhead'
  | 'gilded_plating'
  | 'field_canteen'
  | 'emergency_chute'
  | 'rivet_patch_kit'
  // Map & Economy (5)
  | 'barons_signet'
  | 'scavengers_habit'
  | 'ace_mechanic'
  | 'warrant_hunter'
  | 'golden_compass'
  | 'marked_card'
  // Boss (9)
  | 'yarn_ball_cannon'
  | 'ante_up'
  | 'silk_spinneret'
  | 'crucible_heart'
  | 'cracked_bell'
  | 'vault_key'
  | 'phase_echo'
  | 'angler_lantern'
  | 'noon_prism';

export interface RelicDef {
  id: RelicId;
  name: string;
  bucket: RelicBucket;
  summary: string;
  accentColor: string;
  isStarter?: boolean;
  /** Only this boss, or in Act 3 its first ace, carries it. */
  boss?: BossKindId;
  price: number;
}

export interface BarrelState {
  /** 4 (Act 1) -> 6 (after Act 1 Boss) -> 8 (after Act 2 Boss) */
  slotCount: number;
  slots: (ModuleItem | null)[];
  /** Per-slot Field Tune-Up enchantments keyed by 0-based slot index. */
  enchantments: Record<number, SlotEnchantment>;
  /** 2-Slot Wing Reserve (expandable to 3 via Extra Wing Clamp tune-up). */
  reserveCapacity: number;
  reserve: ModuleItem[];
  /** Boss-only structural Airframe Retrofits. */
  retrofits: RetrofitId[];
  /** Chamber index (0-based) for slot-based retrofits (gold collars). */
  retrofitSlots?: Partial<Record<RetrofitId, number>>;
}

export interface TriggerBinding {
  type: TriggerType;
  /** Compatibility event name read by preserved ordnance handlers. */
  event: LegacyTriggerEvent;
  sourceSlotIndex: number;
  payload: CastNode;
  powerMult: number;
  /** Hand-Me-Down link card: bonus damage per remaining pierce/bounce (cap 8). */
  handMeDownBonusPerSpare?: number;
  /** Double-Stamped retrofit on this trigger: fires payload a second time at 60% power sharing charge. */
  doubleStampedTrigger?: boolean;
  /** Open Circuit rare modifier: ignores recharge at fixed power (0.5 base / 0.65 +). */
  openCircuitPower?: number;
  timerIntervalSec?: number;
  zonePulseIntervalSec?: number;
  maxPulses?: number;
  pulseIntervalSec?: number;
  delay?: number;
  maxBounceTriggers?: number;
  chance?: number;
  damageScale?: number;
  interval?: number;
  maxTriggers?: number;
  target?: CastNode;
}

export interface CastNode {
  archetypeId: ProjectileModuleId;
  archetype: ProjectileArchetype;
  projectileType: ProjectileArchetype;
  pattern: 'standard' | 'ring' | 'wingtip';
  color: string;
  spreadMult: number;
  armorShredMult: number;
  anchorDamageBonus: number;
  rippleStaggerSec: number;
  wingtipSpanPx: number;
  wingtipConvergeDeg?: number;
  sirenDropDelay?: number;
  sourceSlotIndex: number;
  upgraded: boolean;
  depth: number;
  damage: number;
  fireIntervalSec: number;
  count: number;
  spreadDeg: number;
  speed: number;
  lifetime: number;
  radius: number;
  pierce: number;
  bounces: number;
  critChance: number;
  critMult: number;
  homingTurnRate: number;
  armorShred: number;
  ringVolley: boolean;
  burstRepeats: number;
  isBeam: boolean;
  isZone: boolean;
  isMine: boolean;
  isVortex: boolean;
  isChaff: boolean;
  isSiren: boolean;
  isBallLightning: boolean;
  isPincer: boolean;
  appliesIgnite: boolean;
  appliesRime: number;
  appliesAcid: number;
  appliesCharge: boolean;
  chainTargets: number;
  bonusVsBurning: number;
  bonusVsAcid: number;
  /** Runtime geometry / status fields read by preserved ordnance emitters */
  homing: number;
  homingMaxTurnRad: number;
  explosionRadius: number;
  accelMult: number;
  burningBonusMult: number;
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  chainDamageMult: number;
  loneBonusMult: number;
  bounceDamageRamp: number;
  bounceSpeedRamp: number;
  maxBounceStacks: number;
  zoneRadius: number;
  zoneDuration: number;
  zoneDps: number;
  zoneDpsMult: number;
  zoneTriggerIcdSec: number;
  returnApexSec: number;
  returnDamageBonus: number;
  mineArmDelay: number;
  mineTriggerRadius: number;
  mineBlastRadius: number;
  vortexRadius: number;
  vortexDuration: number;
  vortexPullStrength: number;
  vortexPullSpeed: number;
  vortexDps: number;
  vortexDpsMult: number;
  vortexBossBonusMult: number;
  forkCount: number;
  forkDamageMult: number;
  slagSplitCount: number;
  slagDamageMult: number;
  wispCount: number;
  wispDamageMult: number;
  chaffClearCap: number;
  chaffClearChance: number;
  chaffDamagePerClear: number;
  chaffRadius: number;
  chaffDuration: number;
  chaffSpeedBoost: number;
  corkscrewAmplitude: number;
  corkscrewFrequency: number;
  afterburnerDelay: number;
  afterburnerSpeedMult: number;
  afterburnerDamageBonus: number;
  concussiveVulnBonus: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  ballZapRange: number;
  ballZapRadius: number;
  ballZapInterval: number;
  ballZapTargets: number;
  ballZapDamageMult: number;
  beamRange: number;
  beamWidth: number;
  beamDuration: number;
  sirenTravelTime: number;
  sirenBlastRadius: number;
  pincerArcSpanPx: number;
  pincerApexDist: number;
  pincerClapRadius: number;
  pincerClapBonusMult: number;
  pincerShatterPotency: number;
  orbits: boolean;
  boomerangTurns: number;
  spireRadius: number;
  spirePulseInterval: number;
  spirePulseCount: number;
  spireNovaShards: number;
  rimeFractureCount: number;
  rimeFractureDmgMult: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  chargeOnHit: number;
  igniteDpsMult: number;
  igniteDuration: number;
  scorchedDuration: number;
  scorchedBonusMult: number;
  sunderDuration: number;
  sunderBonusMult: number;
  fractureDuration: number;
  fractureBonusMult: number;
  pierceDamageRamp: number;
  pierceDamageRampMax: number;
  eliteBossBonusMult: number;
  resonantStatusBonusMult: number;
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveSplashRadius: number;
  bellowsMaxRadius: number;
  waspSwarmCount: number;
  waspCorrodedBonusPerStack: number;
  corrosiveTickSpeedMult: number;
  /** How many of its hits' burns add up on one foe. 1: only the strongest counts. */
  burnStackMax: number;
  /** The same for acid, once the foe holds full Acid stacks. */
  acidStackMax: number;
  corrosiveBoilMult: number;
  corrodeDuration: number;
  corrodeDpsMult: number;
  rimeStacksOnHit: number;
  accentColor: string;
  triggers: TriggerBinding[];
  /** Double-Stamped boss retrofit on this gun: echoes 0.12s later at 70% power. */
  doubleStampedEcho?: boolean;
  /** Slow Burn rare modifier: burn ticks from this gun trigger On-Hit (max 3/s, non-recursive). */
  slowBurn?: boolean;
}

export interface CastBlock {
  blockIndex: number;
  rootNodes: CastNode[];
  fireIntervalSec: number;
  slotIndices: number[];
  /** Alternator link card: swap bonus per step and cap. */
  alternatorStepBonus?: number;
  alternatorMaxBonus?: number;
  /** Fires on its own clock and takes no turn (a Chaff Canister that sets off nothing). */
  alongside?: boolean;
}

export interface CastPlan {
  blocks: CastBlock[];
  /** Precompiled reversed-order blocks used by Palindrome Feed relic (every 4th cast). */
  reversedBlocks: CastBlock[];
  unusedSlotIndices: number[];
  unwiredTriggerIndices: number[];
  estimatedDps: number;
  hasCapacitorBreech: boolean;
  hasEchoBreech: boolean;
  hasTwinBreechSplit: boolean;
  hasTailGun: boolean;
  /** Projectiles in the Wing Reserve that fire every 3rd volley (Wing Guns retrofit). */
  wingNodes: CastNode[];
  /** Chamber index doubled by Lone Wolf relic, if active. */
  doubledSlotIndex?: number;
  /** Clockwork Wingman boss retrofit drone root node. */
  wingmanNode?: CastNode;
  /** Roll-Dump boss retrofit active. */
  hasRollDump?: boolean;
  /** Pinball Breech boss retrofit active. */
  hasPinballBreech?: boolean;
  /** Optional emitter compatibility metadata */
  overchargeBonus?: number;
  weaponMythicAspectId?: string;
  mawBossDamageMult?: number;
  solariusBossDamageMult?: number;
}

export interface FlatDefenseProfile {
  maxHull: number;
  startShield: number;
  flatDamageReduction: number;
  moveSpeedMult: number;
  dashCharges: number;
  dashCooldownSec: number;
  dashDurationSec: number;
  dashSpeed: number;
  heavyRoll: boolean;
  spreadReductionMult: number;
  pickupMagnetRadius: number;
  /** Optional preserved emitter compatibility flags (always inactive in roguelike mode) */
  hasCathedralRefractor?: boolean;
  cathedralRefractorArmorShredAdd?: number;
  cathedralRefractorDamageBonus?: number;
  aetherDynamoAwakened?: boolean;
  imprintBossDamageMult?: number;
  clockworkSiphonAwakened?: boolean;
  hasSolarAstrolabe?: boolean;
}

export type WaveModifierId =
  | 'hold_the_line'
  | 'treasure_cat'
  | 'flak_barrage'
  | 'high_altitude_crosswind'
  | 'airship_escort'
  | 'stormfront_slalom'
  | 'rival_ace_duel'
  | 'swarm'
  | 'ace_squadron';

export interface WaveModifierHudInfo {
  id: WaveModifierId | 'flight_log';
  name: string;
  objectiveText?: string;
  progressPct?: number;
  completed?: boolean;
  failed?: boolean;
  accentColor?: string;
  shortRule?: string;
  lootSummary?: string;
  accentHex?: string;
  statusLabel?: string;
  progress?: number;
  /** Also shown while a boss bar is up. */
  staysWithBoss?: boolean;
  intensityTier?: number;
  treasureCatHpPct?: number;
  treasureCatDir?: string | number;
  treasureCatEtaSec?: number;
}

export type RunNodeType =
  | 'skirmish'
  | 'elite'
  | 'sky_event'
  /** The Gilded Baron: a fight that opens his Bazaar if he is shot down. */
  | 'bazaar'
  | 'hangar'
  | 'boss';

export type BossKindId =
  | 'boss_zeppelin'
  | 'boss_rook'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_maw_leviathan'
  | 'boss_solarius_light'
  | 'boss_vault_king';

export type SkirmishIntelId =
  | 'supply_convoy'
  | 'ordnance_patrol'
  | 'armored_escort'
  | 'elemental_wing';

export type AirspaceFrontId = 'tailwind' | 'storm_front' | 'quiet_thermals';

export interface RunMapNode {
  id: string;
  act: 1 | 2 | 3;
  row: number;
  col: number;
  xNorm: number;
  type: RunNodeType;
  label: string;
  nextIds: string[];
  visited: boolean;
  cleared: boolean;
  skyEventModifier?: WaveModifierId;
  skirmishIntel?: SkirmishIntelId;
  airspaceFront?: AirspaceFrontId;
  /** Who strays into this fight from Ascension 1, if anyone. Rolled with the map, so a retry meets the same cat. */
  strayKind?: EnemyKind;
}

export interface ActMap {
  act: 1 | 2 | 3;
  title: string;
  subtitle: string;
  biomeAct: 1 | 2 | 3 | 4;
  bossKind: BossKindId;
  bossName: string;
  bossSubtitle: string;
  rows: number;
  nodes: RunMapNode[];
  /** Primary weather/airspace corridor active in this Act, if any. */
  airspaceFront?: AirspaceFrontId;
}

export interface RunMapGraph {
  seed: number;
  acts: [ActMap, ActMap, ActMap];
}

export type AscensionLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface CombatEncounterConfig {
  id: string;
  nodeId: string;
  act: 1 | 2 | 3;
  /** The sky of a flight log fight without a boss. Otherwise the boss decides (`getFightPlace`). */
  biomeAct: 1 | 2 | 3 | 4;
  nodeType: 'skirmish' | 'elite' | 'sky_event' | 'boss';
  title: string;
  subtitle: string;
  totalWaves: number;
  isBossNode: boolean;
  isEliteNode: boolean;
  bossKind?: BossKindId;
  bossName?: string;
  /** The boss at the end of this act. It decides which cats fly here, and where. */
  actBossKind?: BossKindId;
  skyEventModifier?: WaveModifierId;
  skirmishIntel?: SkirmishIntelId;
  airspaceFront?: AirspaceFrontId;
  strayKind?: EnemyKind;
  ascension: AscensionLevel;
  actNumber: 1 | 2 | 3;
  /** Newcomer help (docs/META_RULES.md): below 1 the boss starts with less hull. */
  bossHullMult?: number;
  /** Chill Mode: stricter active enemy bullet cap and slightly easier bosses. */
  chillMode?: boolean;
  /** Set when this fight belongs to a flight log (docs/CHALLENGE_RULES.md). */
  flight?: FlightRules;
}

/** Light, heavy and sniper cats in one wave. */
export type WaveCount = readonly [light: number, heavy: number, sniper: number];

/** What a flight log changes about one fight. Flights also drop no pickups. */
export interface FlightRules {
  /** Enemies come from the same places in the same order on every attempt. */
  seed: number;
  /** Replaces the usual waves. */
  waves?: readonly WaveCount[];
  enemyHullMult?: number;
  /** Damage of every hit the player takes. */
  damageMult?: number;
  /** Enemy bullets bounce once off the edge and come back slower. */
  bulletsReturn?: boolean;
  maxEnemyBullets?: number;
  /** Share of the damage a shot does before it has bounced. */
  directShotMult?: number;
  /** Leaves out every n-th boss bullet. */
  skipEveryBossShell?: number;
  /** Rook's extra attacks, one per step of the bet. */
  rookStakes?: 0 | 1 | 2 | 3;
  /** Extra hull for light enemies, on top of `enemyHullMult`. */
  lightHullMult?: number;
  /** Whose squads fly, when it is not this act's. */
  rosterAct?: 1 | 2 | 3;
  /** The only sides enemies come from. */
  edges?: readonly ('top' | 'right' | 'bottom' | 'left')[];
  /** How much faster enemies move and attack. */
  enemyPace?: number;
  /** Cloud comes down from the top. Inside it the hull drains; a cleared wave pushes it back. */
  closingSky?: { fromSec: number; toSec: number; share: number; drain: number };
  /** No enemies: hold out in the wind and catch what falls. */
  wind?: { sec: number; parts: number };
  /** Nyx flies beside the player and shoots at the same target, for a while or for the whole fight. */
  wingmate?: { leavesAfterSec?: number };
  /** The Lullaby's spring runs down. Once it is empty the boss gets faster and faster. */
  spring?: { sec: number; fullSec: number };
  /** Counts down. Bullets rolled through give a second back; at zero the hull drains. */
  clock?: { sec: number; fullSec: number; gainCap: number; /** Seconds lost per hit taken. */ hitCost?: number };
  /** Guns only fire for a moment after a roll, and for `throughSec` after a roll through a bullet. */
  engine?: { sec: number; rate: number; throughSec?: number };
  /** Seconds a critical hit takes off the next roll, with Spring-Loaded Breech. */
  critRollSec?: number;
  /** Plate stops most damage until it carries this many stacks of acid. */
  plate?: { stacks: number; /** Seconds until an opened plate grows back, bosses aside. */ regrowSec?: number };
  /** A mail barge to protect. Losing it ends the flight. */
  barge?: { hull: number; fullHull: number; heal: number; /** Who shoots at nothing but the barge. */ hunters?: 'heavy' | 'elite' };
  /** Enemies are this much faster until they are cold. */
  front?: { speed: number; /** A warm gust strips everyone's Chill this often. */ gustSec?: number };
  /** Every enemy fires on one shared beat. */
  beat?: { /** Seconds between beats, one after the other, then from the start. */ pattern: readonly number[]; bellSec: number; shots: number };
  /** The plaque over the fight. */
  twist?: { name: string; rule: string };
}

/** What a flight log needs to know about a fight once it is over. */
export interface FlightReport {
  clockLeft: number;
  bargeHull?: number;
  silentSec: number;
  aliveSec: number;
  /** Bullets rolled through while the sky keeps time. */
  beatsDodged: number;
  attacksCancelled: number;
  partsCaught: number;
  /** The spring ran out at some point. */
  springEmpty: boolean;
  /** Every enemy of the fight died to acid. */
  acidOnly: boolean;
}

export interface BazaarModuleOffer {
  offerId: string;
  module: ModuleItem;
  price: number;
  purchased: boolean;
}

export interface BazaarRelicOffer {
  offerId: string;
  relic: RelicDef;
  price: number;
  purchased: boolean;
}

export interface BazaarStock {
  nodeId: string;
  modules: BazaarModuleOffer[];
  relic: BazaarRelicOffer | null;
  repairCost: number;
  repairAmount: number;
  repairPurchased: boolean;
  discountPct: number;
}

export interface NodeRewardState {
  nodeId: string;
  nodeType: 'skirmish' | 'elite' | 'sky_event' | 'boss';
  scripEarned: number;
  skipScripBonus: number;
  moduleChoices: ModuleItem[];
  modulePicked: boolean;
  /** Times this crate was swapped for scrip (`runMap/draftReroll.ts`). */
  paidRerolls?: number;
  relicChoice: RelicDef | null;
  /** Marked Card: the other relic on the table. Taking one leaves the other. */
  otherRelicChoice?: RelicDef | null;
  relicClaimed: boolean;
  tuneUpChoices: FieldTuneUp[];
  tuneUpPicked: boolean;
  retrofitChoices: AirframeRetrofitDef[];
  retrofitPicked: boolean;
  slotsGranted: number;
  hullRecovered: number;
  /** The Gilded Baron was shot down: his Bazaar opens after these rewards. */
  opensBazaar?: boolean;
}

/** What can stand in a Field Hangar besides the repair bay (`runMap/hangar.ts`). */
export type HangarStationId = 'forge' | 'trade_in' | 'tune_up' | 'move_tune_up';

export interface RunState {
  runId: string;
  seed: number;
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  /** Chill Mode: stricter enemy bullet cap, slightly easier bosses, no higher Altitude unlocks. */
  chillMode?: boolean;
  act: 1 | 2 | 3;
  map: RunMapGraph;
  currentNodeId: string | null;
  hull: number;
  brassScrip: number;
  barrel: BarrelState;
  relicIds: RelicId[];
  airframeTweaks: AirframeTweakId[];
  /** Rare modules already offered this run (never offered twice). */
  offeredRareIds?: ModuleArchetypeId[];
  elitesSlain: number;
  bossesSlain: number;
  nodesCleared: number;
  score: number;
  totalKills: number;
  pendingReward: NodeRewardState | null;
  activeBazaar: BazaarStock | null;
  activeHangarNodeId: string | null;
  hangarStations: HangarStationId[];
  /** Empty unless this visit has the `tune_up` station. */
  hangarTuneUpChoices: FieldTuneUp[];
  /** This visit's shuffled module pool: trade-in offers are the first matches in it. */
  hangarTradeOrder: ModuleArchetypeId[];
  status: 'active' | 'victory' | 'defeat';
  /** What this run may draft and be offered, fixed when it starts. */
  modulePool: ModuleArchetypeId[];
  relicPool: RelicId[];
  /** Permanent max hull bought at the Post. */
  bonusHull: number;
  rerollsLeft: number;
  /** Crew Ledger, on top of the rank's boss recovery. Missing on runs saved before it existed. */
  bossRecoveryBonus?: number;
  safeReturnLeft?: boolean;
  bossesBeaten: BossKindId[];
  /** Accumulated combat seconds across encounters in this run. */
  elapsedCombatSec?: number;
  /** Most recent boss defeated without taking hull damage this run (for Post debriefs). */
  flawlessBossKind?: BossKindId | null;
  /** True if the Gilded Baron was defeated in combat during this run. */
  baronCracked?: boolean;
}

export type RunEndOutcome = 'won' | 'lost' | 'quit';

/** Compact barrel slot snapshot stored in RunHistoryEntry. */
export interface RunHistoryBarrelSlot {
  archetypeId: ModuleArchetypeId;
  upgraded?: boolean;
}

/** Permanent ledger record for a finished run (last 10 kept on MetaSaveState). */
export interface RunHistoryEntry {
  id: string;
  endedAt: number;
  outcome: RunEndOutcome;
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  chillMode?: boolean;
  actReached: 1 | 2 | 3;
  nodesCleared: number;
  kills: number;
  score: number;
  clearTimeSec: number;
  seed: number;
  bossesBeaten: BossKindId[];
  lostTo: BossKindId | null;
  barrel: (RunHistoryBarrelSlot | null)[];
  relicIds: RelicId[];
}

/** The last run as the Winghound Post remembers it. */
export interface PostLanding {
  outcome: RunEndOutcome;
  planeId: StarterPlaneId;
  act: 1 | 2 | 3;
  payout: { label: string; amount: number }[];
  total: number;
  odileLine: string;
  /** Only one story scene plays per landing. */
  scenePlayed: boolean;
}

export interface MetaSaveState {
  version: number;
  totalRuns: number;
  totalWins: number;
  totalBossesDefeated: number;
  maxUnlockedAscension: AscensionLevel;
  highestAscensionCleared: number;
  bestScore: number;
  postmarks: number;
  /** Chart page ids (`meta/chartPages.ts`). Every unlock is derived from this list. */
  restoredPages: string[];
  bossKills: Partial<Record<BossKindId, number>>;
  bossLosses: Partial<Record<BossKindId, number>>;
  /**
   * Story scenes already seen, in order (`story/postStory.ts`), and `nyx_S7` or `nyx_S8`
   * once Nyx has been met after that scene.
   */
  playedBeats: string[];
  /** Chart pages looked at since they opened. Tabs mark the others as new. */
  seenPages: string[];
  /** The logbook keeps the merged opening scene for players who won their first run. */
  firstRunWon: boolean;
  /** Has flown a barrel where a trigger links two guns. Until then drafts teach it. */
  triggerLinked: boolean;
  disabledUpgrades: string[];
  /** Crew Ledger, Known Route: the boss asked for. Null leaves every act to chance. */
  knownRoute: BossKindId | null;
  lastPlaneId: StarterPlaneId;
  ascensionByPlane: Partial<Record<StarterPlaneId, AscensionLevel>>;
  /** Remembers whether the player prefers Chill Mode when launching a new sortie. */
  chillMode?: boolean;
  /** Landings per pilot. Their own stories wait for a few. */
  landingsByPlane: Partial<Record<StarterPlaneId, number>>;
  lossStreak: number;
  lastLandingAt: number;
  /**
   * Landings since the story last moved without meeting Nyx. After three, Odile passes on her line.
   * `runs` is null once she has been met or her wire was read out.
   */
  nyxWait: { stage: string; runs: number | null } | null;
  lastLanding: PostLanding | null;
  /** How each flight log went (`challenges/flightLogs.ts`), by log id. */
  flightLogs: Record<string, FlightRecord>;
  /** Last 10 finished runs, newest first. */
  runHistory: RunHistoryEntry[];
  /** Biome ids (`biomes.ts`) whose Arrival Dispatch Card has been shown. */
  seenBiomes: string[];
  /** Living Post cross-cast banter vignette ids already played (`story/postBanter.ts`). */
  seenBanterIds: string[];
  /** True once the player has opened the Relic Cabinet after S7 unlocked relic lore. */
  seenRelicLoreBadge: boolean;
  /** One-time world radio event ids (first Sky Event, first Altitude 1+ climb). */
  seenWorldChatter: string[];
}

export interface FlightRecord {
  attempts: number;
  /** Stages lost. */
  fails: number;
  delivered: boolean;
  gold: boolean;
  /** The flight still under way, ready at the stage it had reached. */
  checkpoint?: FlightState;
}

export type InCombatPickupKind = 'scrip_coin' | 'repair_rivet' | 'overcharge_cell';

export interface BossHudInfo {
  id: number;
  name: string;
  subtitle: string;
  arenaName: string;
  hp: number;
  maxHp: number;
  armor?: number;
  maxArmor?: number;
  phase: 1 | 2 | 3;
  staggered: boolean;
  isMiniboss?: boolean;
  accentHex?: string;
}

export interface HudToast {
  id: string;
  text: string;
  color: string;
  createdAt: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownProgress: number;
  isDashing: boolean;
  overchargeCellTimer: number;
  brassScripRun: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  kills: number;
  score: number;
  fps: number;
  activeBullets: number;
  overchargeEvents: number;
  waveBannerText: string | null;
  boss: BossHudInfo | null;
  waveModifier: WaveModifierHudInfo | null;
  encounterTitle: string;
  act: 1 | 2 | 3;
  nodeType: 'skirmish' | 'elite' | 'sky_event' | 'boss';
  combatElapsedSec: number;
  planeId: StarterPlaneId;
  castBlockCursor: number;
  castBlockCount: number;
  volleyCount: number;
  /** Current recharge fraction (0..1) of each recharging linked payload, keyed by its barrel slot. */
  linkCharge?: Record<number, number>;
}

export interface RunStats {
  encounterId: string;
  nodeId: string;
  act: 1 | 2 | 3;
  nodeType: 'skirmish' | 'elite' | 'sky_event' | 'boss';
  outcome: 'clear' | 'death';
  kills: number;
  damageDealt: number;
  damageTakenHull: number;
  hitsTaken: number;
  dashesUsed: number;
  scripCollected: number;
  remainingHull: number;
  durationSec: number;
  bossDefeated: boolean;
  skyEventCompleted: boolean;
  damageByProjectile?: Partial<Record<ProjectileArchetype, number>>;
  damageTakenBySource?: Record<string, number>;
  repairRivetsDropped?: number;
  overchargeEvents?: number;
  peakBullets?: number;
  /** The boss fell to a shot that had bounced, or was thrown by a bounce. */
  bossFinishedByBounce?: boolean;
  safeReturnUsed?: boolean;
  /** The Gilded Baron was shot down before he got away. */
  baronDefeated?: boolean;
  /** Lowest remaining HP fraction (0..1) reached on the boss during this encounter. */
  bossLowestHpPct?: number;
  flight?: FlightReport;
}

export interface VisualSettings {
  projectileOutlines: boolean;
  showHitboxCore: boolean;
  playerProjectileOpacity: number;
  screenShake: boolean;
  reducedFlash: boolean;
}

export const TREASURE_CAT_SPEED = 245;

// Compatibility exports for preserved enemy/renderer modules (never used for ARPG stat scaling)
export type Rarity =
  | 'common'
  | 'magic'
  | 'rare'
  | 'legendary'
  | 'mythic'
  | 'standard'
  | 'brass'
  | 'ace'
  | 'warden';
export type WeaponSpecialtyId = 'standard' | 'barrage' | 'precision' | 'alchemy';
export type BountyMutatorId =
  | 'canyon_corridor'
  | 'low_ceiling'
  | 'overdrive_airspace'
  | 'rival_ace'
  | 'crosswind_gale'
  | 'crosswind'
  | 'high_altitude'
  | 'overcharged_munitions'
  | 'ricochet_walls'
  | 'eye_of_storm'
  | 'volatile_elites';
export type EternalLightCrown = 'solar' | 'radiant' | 'eclipse' | 'none';

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; bg: string; border: string; glow: string }
> = {
  common: {
    label: 'Base',
    color: '#E6DCC8',
    bg: '#1F2937',
    border: '#64748B',
    glow: 'rgba(230, 220, 200, 0.35)',
  },
  standard: {
    label: 'Base',
    color: '#E6DCC8',
    bg: '#1F2937',
    border: '#64748B',
    glow: 'rgba(230, 220, 200, 0.35)',
  },
  magic: {
    label: 'Tuned',
    color: '#7DD3FC',
    bg: '#0C2D48',
    border: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  brass: {
    label: 'Brass',
    color: '#F5B041',
    bg: '#3B2809',
    border: '#D97706',
    glow: 'rgba(245, 176, 65, 0.45)',
  },
  rare: {
    label: 'Upgraded+',
    color: '#FBBF24',
    bg: '#3B2809',
    border: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.5)',
  },
  ace: {
    label: 'Ace',
    color: '#FBBF24',
    bg: '#3B2809',
    border: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.5)',
  },
  legendary: {
    label: 'Relic',
    color: '#FB923C',
    bg: '#431407',
    border: '#F97316',
    glow: 'rgba(249, 115, 22, 0.55)',
  },
  warden: {
    label: 'Warden',
    color: '#34D399',
    bg: '#064E3B',
    border: '#10B981',
    glow: 'rgba(52, 211, 153, 0.55)',
  },
  mythic: {
    label: 'Retrofit',
    color: '#C084FC',
    bg: '#2E1065',
    border: '#A855F7',
    glow: 'rgba(168, 85, 247, 0.6)',
  },
};
