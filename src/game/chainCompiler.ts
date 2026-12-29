/**
 * Deterministic Left-to-Right Forward Chain Compiler for Winghound Roguelike
 * (docs/ORDNANCE_RULES.md, docs/UPGRADE_RULES.md, docs/RELIC_RULES.md).
 */

import { MODULE_BLUEPRINTS } from './ordnance/moduleCatalog';
import { canOrbit, canReturn, hasFlyingShot, isLivingGun, modifierFitsGun, triggerFitsGun } from './ordnance/gunFit';
import { addNodeElements, getElementFields, getNodeElements, giveAllElements } from './ordnance/nodeElements';
import { isRechargingTrigger, relayMinPower, relayRechargeSec } from './ordnance/relayCharge';
import type {
  BarrelState,
  CastBlock,
  CastNode,
  LegacyTriggerEvent,
  ModuleItem,
  ProjectileArchetype,
  ProjectileModuleId,
  RelicId,
  RetrofitId,
  SlotEnchantment,
  TriggerBinding,
  TriggerType,
} from './types';

export const MAX_CHAIN_DEPTH = 3;

const TRIGGER_TO_LEGACY_EVENT: Record<TriggerType, LegacyTriggerEvent> = {
  on_hit: 'onHit',
  on_kill: 'onKill',
  on_crit: 'onCrit',
  on_bounce: 'onBounce',
  on_expire: 'onExpire',
  on_shatter: 'onShatter',
  in_flight: 'onFlight',
  orbit: 'onLaunch',
};

const ARCHETYPE_TO_PROJECTILE_TYPE: Record<ProjectileModuleId, ProjectileArchetype> = {
  rivet_bolt: 'rivet',
  flak_canister: 'flak',
  arc_spark: 'arc',
  homing_wasp: 'rocket',
  incendiary_flare: 'flare',
  napalm_canister: 'napalm',
  sawtooth_disc: 'sawtooth',
  rail_slug: 'pierce',
  brass_nova: 'nova',
  prism_beam: 'beam',
  clockwork_mine: 'mine',
  gravity_vortex: 'vortex',
  siren_torpedo: 'siren',
  chaff_canister: 'chaff',
  ball_lightning: 'ball_lightning',
  hoarfrost_needle: 'hoarfrost',
  cryo_spire: 'cryo_spire',
  glacial_pincer: 'glacial_pincer',
  vitriol_ampoule: 'vitriol',
  blight_wasp: 'blight_wasp',
  big_mine: 'mine',
  queen_wasp: 'rocket',
};

const LONG_BREECH_DAMAGE_MULT = 1.4;
/** Wing Rack: damage of a gun that got a shot from the reserve. */
const EXTRA_SHOT_DAMAGE_MULT = 0.75;
const LONG_BREECH_RATE_MULT = 0.8;
/** Split Manifold: what each of the two shots keeps. */
const SPLIT_MANIFOLD_DAMAGE_MULT = 0.85;
/** Wing Guns fire on every volley that is a multiple of this. */
export const WING_GUNS_EVERY = 3;

/** Lingering fire a gun leaves behind: Napalm's cloud, or the small patch of an Incendiary Flare+. */
function getBurnZone(archetypeId: ProjectileModuleId, up: boolean): { radius: number; duration: number; dpsMult: number } {
  if (archetypeId === 'napalm_canister') {
    return { radius: up ? 100 : 84, duration: up ? 3.8 : 3.2, dpsMult: 1.25 };
  }
  if (archetypeId === 'incendiary_flare' && up) return { radius: 52, duration: 2.5, dpsMult: 0.5 };
  return { radius: 0, duration: 0, dpsMult: 0 };
}

interface PendingMods {
  /** Damage bonuses of modifiers add up (+60% and +32% give +92%); multicast penalties and Long Breech multiply. */
  damageBonus: number;
  damageMult: number;
  fireRateMult: number;
  extraProjectiles: number;
  extraPierce: number;
  extraBounces: number;
  critChanceBonus: number;
  critMultBonus: number;
  homingBonus: number;
  armorShredBonus: number;
  spreadDegDelta: number;
  ringVolley: boolean;
  burstRepeats: number;
  bonusVsBurning: number;
  bonusVsAcid: number;
  appliesIgnite: boolean;
  appliesCharge: boolean;
  extraChainTargets: number;
  extraRime: number;
  extraAcid: number;
  orbits: boolean;
  boomerangTurns: number;
  slowBurn: boolean;
  slotIndices: number[];
}

function createEmptyMods(): PendingMods {
  return {
    damageBonus: 0,
    damageMult: 1,
    fireRateMult: 1,
    extraProjectiles: 0,
    extraPierce: 0,
    extraBounces: 0,
    critChanceBonus: 0,
    critMultBonus: 0,
    homingBonus: 0,
    armorShredBonus: 0,
    spreadDegDelta: 0,
    ringVolley: false,
    burstRepeats: 1,
    bonusVsBurning: 0,
    bonusVsAcid: 0,
    appliesIgnite: false,
    appliesCharge: false,
    extraChainTargets: 0,
    extraRime: 0,
    extraAcid: 0,
    orbits: false,
    boomerangTurns: 0,
    slowBurn: false,
    slotIndices: [],
  };
}

/** Mods every projectile in the barrel starts from. */
function createBarrelMods(retrofits: readonly string[]): PendingMods {
  const mods = createEmptyMods();
  if (retrofits.includes('long_breech')) mods.damageMult = LONG_BREECH_DAMAGE_MULT;
  return mods;
}

function accumulateModifier(
  mods: PendingMods,
  item: ModuleItem,
  slotIndex: number,
  recordSlot = true,
  scale = 1
): void {
  // Shots, pierce and stacks come whole: a partial copy adds half of them, rounded up.
  const wholeCopies = (n: number) => (scale === 1 ? n : Math.round(n / 2));
  const bp = MODULE_BLUEPRINTS[item.archetypeId];
  const up = item.upgraded;
  const dmgMult = up ? (bp.upgradedDamageMult ?? bp.damageMult ?? 1) : (bp.damageMult ?? 1);
  const rateMult = up
    ? (bp.upgradedFireRateMult ?? bp.fireRateMult ?? 1)
    : (bp.fireRateMult ?? 1);
  if (dmgMult > 1) mods.damageBonus += (dmgMult - 1) * scale;
  else mods.damageMult *= scale === 1 ? dmgMult : Math.pow(dmgMult, scale);
  mods.fireRateMult *= scale === 1 ? rateMult : Math.pow(rateMult, scale);
  const extraProj = up
    ? (bp.upgradedExtraProjectiles ?? bp.extraProjectiles ?? 0)
    : (bp.extraProjectiles ?? 0);
  mods.extraProjectiles += wholeCopies(extraProj);
  const extraPierce = up
    ? (bp.upgradedExtraPierce ?? bp.extraPierce ?? 0)
    : (bp.extraPierce ?? 0);
  mods.extraPierce += wholeCopies(extraPierce);
  const extraBounces = up
    ? (bp.upgradedExtraBounces ?? bp.extraBounces ?? 0)
    : (bp.extraBounces ?? 0);
  mods.extraBounces += wholeCopies(extraBounces);
  mods.critChanceBonus +=
    (up ? (bp.upgradedCritChanceBonus ?? bp.critChanceBonus ?? 0) : (bp.critChanceBonus ?? 0)) *
    scale;
  mods.critMultBonus +=
    (up ? (bp.upgradedCritMultBonus ?? bp.critMultBonus ?? 0) : (bp.critMultBonus ?? 0)) * scale;
  mods.homingBonus +=
    (up ? (bp.upgradedHomingBonus ?? bp.homingBonus ?? 0) : (bp.homingBonus ?? 0)) * scale;
  mods.armorShredBonus +=
    (up ? (bp.upgradedArmorShredBonus ?? bp.armorShredBonus ?? 0) : (bp.armorShredBonus ?? 0)) *
    scale;
  mods.spreadDegDelta += (bp.spreadDegDelta ?? 0) * scale;
  if (bp.ringVolley) mods.ringVolley = true;
  const repeats = up ? (bp.upgradedBurstRepeats ?? bp.burstRepeats ?? 1) : (bp.burstRepeats ?? 1);
  if (repeats > 1) {
    mods.burstRepeats += wholeCopies(repeats - 1);
  }
  mods.bonusVsBurning +=
    (up ? (bp.upgradedBonusVsBurning ?? bp.bonusVsBurning ?? 0) : (bp.bonusVsBurning ?? 0)) * scale;
  mods.bonusVsAcid +=
    (up ? (bp.upgradedBonusVsAcid ?? bp.bonusVsAcid ?? 0) : (bp.bonusVsAcid ?? 0)) * scale;
  if (up && item.archetypeId === 'thermal_overpressure') {
    mods.appliesIgnite = true;
  }
  if (item.archetypeId === 'slow_burn') {
    mods.slowBurn = true;
    if (up) mods.appliesIgnite = true;
  }
  if (bp.appliesCharge) mods.appliesCharge = true;
  const extraChain = up
    ? (bp.upgradedChainTargets ?? bp.chainTargets ?? 0)
    : (bp.chainTargets ?? 0);
  mods.extraChainTargets += wholeCopies(extraChain);
  const extraRime = up ? (bp.upgradedRime ?? bp.appliesRime ?? 0) : (bp.appliesRime ?? 0);
  mods.extraRime += wholeCopies(extraRime);
  const extraAcid = up ? (bp.upgradedAcid ?? bp.appliesAcid ?? 0) : (bp.appliesAcid ?? 0);
  mods.extraAcid += wholeCopies(extraAcid);
  if (bp.orbits) mods.orbits = true;
  mods.boomerangTurns = Math.max(
    mods.boomerangTurns,
    up ? (bp.upgradedBoomerangTurns ?? bp.boomerangTurns ?? 0) : (bp.boomerangTurns ?? 0)
  );
  if (recordSlot) mods.slotIndices.push(slotIndex);
}

/** Applies a modifier under retrofit attenuation rules (Sympathetic Breech, Two-Way Manifold, Wing Rack). */
function accumulatePartialModifier(
  mods: PendingMods,
  item: ModuleItem,
  opts: {
    damageScale: number;
    critScale: number;
    allowFireRate: boolean;
    allowMulticast: boolean;
    extraShotBudget?: { left: number };
    utilityScale?: number;
  }
): void {
  const bp = MODULE_BLUEPRINTS[item.archetypeId];
  if (!bp || bp.link) return;
  if (!opts.allowMulticast && item.kind === 'multicast') return;
  const up = item.upgraded;
  const uScale = opts.utilityScale ?? 1;

  const dmgMult = up ? (bp.upgradedDamageMult ?? bp.damageMult ?? 1) : (bp.damageMult ?? 1);
  if (dmgMult > 1) mods.damageBonus += (dmgMult - 1) * opts.damageScale;
  else if (dmgMult < 1 && opts.allowMulticast) {
    mods.damageMult *= Math.pow(dmgMult, opts.damageScale);
  }

  if (opts.allowFireRate) {
    const rateMult = up
      ? (bp.upgradedFireRateMult ?? bp.fireRateMult ?? 1)
      : (bp.fireRateMult ?? 1);
    mods.fireRateMult *= uScale === 1 ? rateMult : Math.pow(rateMult, uScale);
  }

  if (opts.allowMulticast && opts.extraShotBudget && opts.extraShotBudget.left > 0) {
    const rawExtra = up
      ? (bp.upgradedExtraProjectiles ?? bp.extraProjectiles ?? 0)
      : (bp.extraProjectiles ?? 0);
    if (rawExtra > 0) {
      const add = Math.min(opts.extraShotBudget.left, Math.max(1, Math.round(rawExtra * uScale)));
      mods.extraProjectiles += add;
      opts.extraShotBudget.left -= add;
      // On a gun with one shot this doubles it, so the shot is not free.
      if (add > 0) mods.damageMult *= EXTRA_SHOT_DAMAGE_MULT;
    }
  }

  const pierce = up ? (bp.upgradedExtraPierce ?? bp.extraPierce ?? 0) : (bp.extraPierce ?? 0);
  mods.extraPierce += uScale === 1 ? pierce : Math.round(pierce * uScale);
  const bounces = up ? (bp.upgradedExtraBounces ?? bp.extraBounces ?? 0) : (bp.extraBounces ?? 0);
  mods.extraBounces += uScale === 1 ? bounces : Math.round(bounces * uScale);
  mods.homingBonus +=
    (up ? (bp.upgradedHomingBonus ?? bp.homingBonus ?? 0) : (bp.homingBonus ?? 0)) * uScale;
  mods.critChanceBonus +=
    (up ? (bp.upgradedCritChanceBonus ?? bp.critChanceBonus ?? 0) : (bp.critChanceBonus ?? 0)) *
    opts.critScale;
  mods.critMultBonus +=
    (up ? (bp.upgradedCritMultBonus ?? bp.critMultBonus ?? 0) : (bp.critMultBonus ?? 0)) *
    opts.critScale;
  mods.armorShredBonus +=
    (up ? (bp.upgradedArmorShredBonus ?? bp.armorShredBonus ?? 0) : (bp.armorShredBonus ?? 0)) *
    opts.critScale;
  mods.bonusVsBurning +=
    (up ? (bp.upgradedBonusVsBurning ?? bp.bonusVsBurning ?? 0) : (bp.bonusVsBurning ?? 0)) *
    opts.damageScale;
  mods.bonusVsAcid +=
    (up ? (bp.upgradedBonusVsAcid ?? bp.bonusVsAcid ?? 0) : (bp.bonusVsAcid ?? 0)) *
    opts.damageScale;

  // Elements always apply at full strength across Sympathetic Breech, Two-Way Manifold, and Wing Rack.
  if (up && item.archetypeId === 'thermal_overpressure') mods.appliesIgnite = true;
  if (bp.appliesCharge) mods.appliesCharge = true;
  mods.extraChainTargets += up
    ? (bp.upgradedChainTargets ?? bp.chainTargets ?? 0)
    : (bp.chainTargets ?? 0);
  mods.extraRime += up ? (bp.upgradedRime ?? bp.appliesRime ?? 0) : (bp.appliesRime ?? 0);
  mods.extraAcid += up ? (bp.upgradedAcid ?? bp.appliesAcid ?? 0) : (bp.appliesAcid ?? 0);
}

function buildCastNode(
  item: ModuleItem,
  slotIndex: number,
  mods: PendingMods,
  enchantment: SlotEnchantment | undefined,
  relics: Set<RelicId>,
  globalFireRateMult: number,
  spreadReductionMult: number,
  depth: number
): CastNode {
  const bp = MODULE_BLUEPRINTS[item.archetypeId];
  const up = item.upgraded;
  const archetypeId = item.archetypeId as ProjectileModuleId;

  const baseDmg = up ? (bp.upgradedDamage ?? bp.baseDamage ?? 16) : (bp.baseDamage ?? 16);
  const baseInterval = up
    ? (bp.upgradedFireIntervalSec ?? bp.fireIntervalSec ?? 0.45)
    : (bp.fireIntervalSec ?? 0.45);
  const baseCount = up ? (bp.upgradedPelletCount ?? bp.pelletCount ?? 1) : (bp.pelletCount ?? 1);
  const basePierce = up ? (bp.upgradedPierce ?? bp.basePierce ?? 0) : (bp.basePierce ?? 0);
  const baseBounces = up ? (bp.upgradedBounces ?? bp.baseBounces ?? 0) : (bp.baseBounces ?? 0);
  const baseCrit = up
    ? (bp.upgradedCritChance ?? bp.baseCritChance ?? 0.08)
    : (bp.baseCritChance ?? 0.08);
  const baseChain = up ? (bp.upgradedChainTargets ?? bp.chainTargets ?? 0) : (bp.chainTargets ?? 0);
  const baseRime = up ? (bp.upgradedRime ?? bp.appliesRime ?? 0) : (bp.appliesRime ?? 0);
  const baseAcid = up ? (bp.upgradedAcid ?? bp.appliesAcid ?? 0) : (bp.appliesAcid ?? 0);

  let damage = baseDmg * (1 + mods.damageBonus) * mods.damageMult;
  let fireRateMult = mods.fireRateMult * globalFireRateMult;
  let count = baseCount + mods.extraProjectiles;
  let spreadDeg = Math.max(0, (bp.spreadDeg ?? 4) + mods.spreadDegDelta);
  let speed = bp.speed ?? 700;
  let appliesIgnite = Boolean(bp.appliesIgnite) || mods.appliesIgnite;

  // Slot Enchantments (Field Tune-Ups)
  if (enchantment) {
    if (enchantment.id === 'overbored_rifling') damage *= 1.25;
    if (enchantment.id === 'hair_trigger_pin') fireRateMult *= 1.18;
    if (enchantment.id === 'phosphor_sleeve') appliesIgnite = true;
    if (enchantment.id === 'twin_pin_clamp') count += 1;
    if (enchantment.id === 'stabilizer_fins') {
      spreadDeg *= 0.7;
      speed *= 1.2;
    }
  }

  // Split Manifold relic: single-shot projectiles gain +1 shot
  if (relics.has('split_manifold') && count === 1 && !bp.isBeam && !bp.isVortex) {
    count = 2;
    damage *= SPLIT_MANIFOLD_DAMAGE_MULT;
    spreadDeg = Math.max(spreadDeg, 8);
  }

  const ringVolley = Boolean(bp.ringVolley) || mods.ringVolley;
  if (!ringVolley) {
    spreadDeg *= spreadReductionMult;
  }

  const totalChain =
    baseChain +
    mods.extraChainTargets +
    (relics.has('conductive_coupling') && (baseChain > 0 || mods.extraChainTargets > 0)
      ? 1
      : 0);

  const fireIntervalSec = Math.max(0.11, baseInterval / Math.max(0.35, fireRateMult));

  const projectileType = ARCHETYPE_TO_PROJECTILE_TYPE[archetypeId] ?? 'rivet';
  const burnZone = getBurnZone(archetypeId, up);

  return {
    archetypeId,
    archetype: archetypeId,
    projectileType,
    pattern: ringVolley ? 'ring' : 'standard',
    color: bp.accentColor,
    spreadMult: 1,
    armorShredMult: Math.min(0.85, mods.armorShredBonus),
    anchorDamageBonus: 0,
    rippleStaggerSec: 0,
    wingtipSpanPx: 0,
    sourceSlotIndex: slotIndex,
    upgraded: up,
    depth: Math.min(MAX_CHAIN_DEPTH, depth),
    damage,
    fireIntervalSec,
    count: Math.max(1, Math.round(count)),
    spreadDeg,
    speed,
    lifetime: bp.lifetime ?? 1.4,
    radius: bp.radius ?? 6,
    pierce: basePierce + mods.extraPierce,
    bounces: baseBounces + mods.extraBounces,
    critChance: Math.min(0.95, baseCrit + mods.critChanceBonus),
    critMult: 1.65 + mods.critMultBonus,
    homingTurnRate: (bp.homingTurnRate ?? 0) + mods.homingBonus,
    armorShred: Math.min(0.85, mods.armorShredBonus),
    ringVolley,
    burstRepeats: mods.burstRepeats,
    isBeam: Boolean(bp.isBeam),
    isZone: Boolean(bp.isZone),
    isMine: Boolean(bp.isMine),
    isVortex: Boolean(bp.isVortex),
    isChaff: Boolean(bp.isChaff),
    isSiren: Boolean(bp.isSiren),
    isBallLightning: Boolean(bp.isBallLightning),
    isPincer: Boolean(bp.isPincer),
    ...getElementFields({
      ignite: appliesIgnite,
      rime: baseRime + mods.extraRime,
      acid: baseAcid + mods.extraAcid,
      charge: Boolean(bp.appliesCharge) || mods.appliesCharge,
      chainTargets: totalChain,
    }),
    bonusVsBurning: mods.bonusVsBurning,
    bonusVsAcid: mods.bonusVsAcid,
    // Runtime geometry / status fields gated strictly to matching archetypes
    homing: (bp.homingTurnRate ?? 0) + mods.homingBonus,
    homingMaxTurnRad: (bp.homingTurnRate ?? 0) + mods.homingBonus > 0 ? Math.PI * 1.4 : 0,
    explosionRadius: bp.isMine ? (up ? 124 : 96) : bp.isZone ? burnZone.radius * 0.8 : 0,
    accelMult: 1,
    burningBonusMult: mods.bonusVsBurning,
    chainFalloff: 0.78,
    bounceDamageRamp: archetypeId === 'sawtooth_disc' ? 0.2 : 0,
    bounceSpeedRamp: archetypeId === 'sawtooth_disc' ? 0.08 : 0,
    maxBounceStacks: archetypeId === 'sawtooth_disc' ? 4 : 0,
    zoneRadius: burnZone.radius,
    zoneDuration: burnZone.duration,
    zoneDps: Math.round(damage * burnZone.dpsMult),
    zoneDpsMult: burnZone.dpsMult,
    zoneTriggerIcdSec: 0.45,
    returnApexSec: 0,
    returnDamageBonus: 0,
    mineArmDelay: bp.isMine ? 0.25 : 0,
    mineTriggerRadius: bp.isMine ? (up ? 84 : 68) : 0,
    mineBlastRadius: bp.isMine ? (up ? 124 : 96) : 0,
    vortexRadius: bp.isVortex ? (up ? 148 : 118) : 0,
    vortexDuration: bp.isVortex ? (up ? 3.6 : 2.8) : 0,
    vortexPullStrength: bp.isVortex ? (up ? 245 : 190) : 0,
    vortexPullSpeed: bp.isVortex ? (up ? 245 : 190) : 0,
    vortexDps: bp.isVortex ? Math.max(8, Math.round(damage * 0.65)) : 0,
    vortexDpsMult: bp.isVortex ? 0.5 : 0,
    vortexBossBonusMult: bp.isVortex ? 0.2 : 0,
    vortexBulletSlow: bp.isVortex ? 0.65 : 0,
    forkCount: 0,
    forkDamageMult: 0,
    slagSplitCount: 0,
    slagDamageMult: 0,
    wispCount: 0,
    wispDamageMult: 0,
    chaffClearCap: bp.isChaff ? (up ? 7 : 4) : 0,
    chaffClearChance: bp.isChaff ? 1 : 0,
    chaffDamagePerClear: bp.isChaff ? 0 : 0,
    chaffRadius: bp.isChaff ? (up ? 135 : 105) : 0,
    chaffDuration: bp.isChaff ? 2.2 : 0,
    chaffSpeedBoost: bp.isChaff ? 1.25 : 0,
    corkscrewAmplitude: 0,
    corkscrewFrequency: 0,
    afterburnerDelay: 0,
    afterburnerSpeedMult: 1,
    afterburnerDamageBonus: 0,
    concussiveVulnBonus: 0,
    staticChainJumps: 0,
    staticChainRange: 0,
    staticChainDamageMult: 0,
    ballZapRange: bp.isBallLightning ? (up ? 150 : 120) : 0,
    ballZapRadius: bp.isBallLightning ? (up ? 150 : 120) : 0,
    ballZapInterval: bp.isBallLightning ? 0.25 : 0,
    ballZapTargets: bp.isBallLightning ? (up ? 3 : 2) + mods.extraPierce : 0,
    ballZapDamageMult: bp.isBallLightning ? 0.95 : 0,
    beamRange: bp.isBeam ? 960 : 0,
    beamWidth: bp.isBeam ? (up ? 22 : 14) : 0,
    beamDuration: bp.isBeam ? 0.22 : 0,
    sirenTravelTime: bp.isSiren ? 0.55 : 0,
    sirenBlastRadius: bp.isSiren ? (up ? 132 : 104) : 0,
    pincerArcSpanPx: bp.isPincer ? (up ? 112 : 88) : 0,
    pincerApexDist: bp.isPincer ? 280 : 0,
    pincerClapRadius: bp.isPincer ? (up ? 92 : 70) : 0,
    pincerClapBonusMult: bp.isPincer ? (up ? 0.92 : 0.8) : 0,
    pincerShatterPotency: bp.isPincer ? 1.25 : 1,
    orbits: mods.orbits && canOrbit(archetypeId),
    boomerangTurns: canReturn(archetypeId) ? mods.boomerangTurns : 0,
    spireRadius: bp.isSpire ? (up ? 130 : 110) : 0,
    spirePulseInterval: 0.62,
    spirePulseCount: bp.isSpire ? 3 : 0,
    spireNovaShards: bp.isSpire ? 6 : 0,
    rimeFractureCount: 0,
    rimeFractureDmgMult: 0,
    shatterBonusMult: 0,
    shatterSplintersAdd: 0,
    scorchedDuration: 0,
    scorchedBonusMult: 0,
    sunderDuration: mods.armorShredBonus > 0 ? 3.5 : 0,
    sunderBonusMult: mods.armorShredBonus > 0 ? 0.18 : 0,
    fractureDuration: 0,
    fractureBonusMult: 0,
    pierceDamageRamp: 0,
    pierceDamageRampMax: 0,
    eliteBossBonusMult: 0,
    resonantStatusBonusMult: 0,
    corrosiveSplashRadius: archetypeId === 'vitriol_ampoule' ? (up ? 96 : 74) : 0,
    bellowsMaxRadius: 0,
    // Darts already come from `count`; a swarm multiplier here would triple them
    waspSwarmCount: archetypeId === 'blight_wasp' ? 1 : 0,
    waspCorrodedBonusPerStack:
      (up ? (bp.upgradedBonusVsAcid ?? bp.bonusVsAcid ?? 0) : (bp.bonusVsAcid ?? 0)) /
      CORRODED_MAX_STACKS,
    // Alkahest Catalyst only: faster acid ticks, and Boil from 3 Corroded stacks
    corrosiveTickSpeedMult: mods.bonusVsAcid,
    burnStackMax: (up ? bp.upgradedBurnStackMax : bp.burnStackMax) ?? 1,
    acidStackMax: (up ? bp.upgradedAcidStackMax : bp.acidStackMax) ?? 1,
    corrosiveBoilMult: mods.bonusVsAcid,
    accentColor: bp.accentColor,
    triggers: [],
    ...(mods.slowBurn ? { slowBurn: true } : {}),
  };
}

/** Prismatic Chamber's price for carrying four elements at once (decision 0058). */
const PRISMATIC_DAMAGE_MULT = 0.75;
/** How much of a module Lone Wolf and Double-Stamped add on top of the module itself. */
const SECOND_COPY_SCALE = 0.4;

interface IndexedSlot {
  slotIndex: number;
  item: ModuleItem;
}

function compileSequence(
  entries: IndexedSlot[],
  enchantments: Record<number, SlotEnchantment>,
  relics: Set<RelicId>,
  retrofits: readonly string[],
  globalFireRateMult: number,
  spreadReductionMult: number,
  allowLoneWolf = true,
  reserve: readonly ModuleItem[] = [],
  retrofitSlots: Partial<Record<RetrofitId, number>> = {}
): {
  blocks: CastBlock[];
  unusedSlotIndices: number[];
  unwiredTriggerIndices: number[];
  doubledSlotIndex?: number;
} {
  const blocks: CastBlock[] = [];
  const unusedSlotIndices: number[] = [];
  const unwiredTriggerIndices: number[] = [];

  const sympatheticActive = retrofits.includes('sympathetic_breech');
  const twoWayActive = retrofits.includes('two_way_manifold') && !retrofits.includes('master_chamber');
  const wingRackActive = retrofits.includes('wing_rack');
  const prismaticSlot = retrofits.includes('prismatic_chamber')
    ? (retrofitSlots.prismatic_chamber ?? 0)
    : -1;
  const doubleStampedSlot = retrofits.includes('double_stamped')
    ? (retrofitSlots.double_stamped ?? 0)
    : -1;
  const pinballActive = retrofits.includes('pinball_breech');
  const applyPostBuildRetrofits = (node: CastNode, slotIdx: number): void => {
    if (slotIdx === prismaticSlot) {
      giveAllElements(node);
      node.damage *= PRISMATIC_DAMAGE_MULT;
    }
    if (slotIdx === doubleStampedSlot) node.doubleStampedEcho = true;
    if (pinballActive) {
      node.bounces += 2;
      node.spreadDeg += 12;
      node.speed *= 0.8;
      node.lifetime *= 1.4;
    }
  };

  // Master Chamber retrofit: the Modifier in Slot 1 is part of every projectile's mods
  const master = retrofits.includes('master_chamber')
    ? entries.find((e) => e.slotIndex === 0 && e.item.kind === 'modifier')
    : undefined;
  const createMods = (): PendingMods => {
    const mods = createBarrelMods(retrofits);
    if (master) accumulateModifier(mods, master.item, master.slotIndex);
    return mods;
  };

  // Looping Feed retrofit: wrap trailing modifiers/multicasts onto Slot 1
  let workingEntries = entries.filter((e) => e !== master);
  const wrappedMods = createMods();
  if (retrofits.includes('looping_feed') && workingEntries.length >= 2) {
    while (
      workingEntries.length > 0 &&
      (workingEntries[workingEntries.length - 1].item.kind === 'modifier' ||
        workingEntries[workingEntries.length - 1].item.kind === 'multicast')
    ) {
      const tail = workingEntries.pop()!;
      accumulateModifier(wrappedMods, tail.item, tail.slotIndex);
    }
  }

  let pendingMods = wrappedMods;
  let pendingOwnMods: IndexedSlot[] = [];
  const ownModsByNode = new WeakMap<CastNode, IndexedSlot[]>();
  const twoWayUsedSlots = new Set<number>();

  const augmentModsForGun = (
    mods: PendingMods,
    gunEntryIdx: number,
    gunItem: ModuleItem,
    isRoot: boolean,
    inheritedCarriers: readonly CastNode[]
  ): void => {
    const applied = new Set<number>(mods.slotIndices);
    // Two-Way Manifold: trailing non-link modifiers immediately after this gun also apply to it (60% damage).
    if (twoWayActive) {
      for (let j = gunEntryIdx + 1; j < workingEntries.length; j += 1) {
        const next = workingEntries[j];
        if (next.item.kind === 'projectile' || next.item.kind === 'trigger') break;
        if (next.item.kind !== 'modifier') continue;
        if (MODULE_BLUEPRINTS[next.item.archetypeId]?.link) continue;
        if (!modifierFitsGun(next.item.archetypeId, gunItem.archetypeId)) continue;
        if (applied.has(next.slotIndex)) continue;
        applied.add(next.slotIndex);
        twoWayUsedSlots.add(next.slotIndex);
        accumulatePartialModifier(mods, next.item, {
          damageScale: 0.6,
          critScale: 1,
          allowFireRate: true,
          allowMulticast: false,
        });
      }
    }
    // Sympathetic Breech: linked gun inherits directly-prior carrier's own modifiers (once per slot, at better rate).
    if (sympatheticActive && inheritedCarriers.length > 0) {
      for (const carrier of inheritedCarriers) {
        const cMods = ownModsByNode.get(carrier) ?? [];
        for (const m of cMods) {
          if (m.item.kind !== 'modifier') continue;
          if (MODULE_BLUEPRINTS[m.item.archetypeId]?.link) continue;
          if (!modifierFitsGun(m.item.archetypeId, gunItem.archetypeId)) continue;
          if (applied.has(m.slotIndex)) continue;
          applied.add(m.slotIndex);
          accumulatePartialModifier(mods, m.item, {
            damageScale: 0.5,
            critScale: 0.5,
            allowFireRate: false,
            allowMulticast: false,
          });
        }
      }
    }
    // Wing Rack: reserve modifiers and multicasts boost every root gun at half strength (full elements, max +1 shot, no Ring Volley).
    if (wingRackActive && isRoot && reserve.length > 0) {
      const budget = { left: 1 };
      for (const rItem of reserve) {
        if (rItem.kind !== 'modifier' && rItem.kind !== 'multicast') continue;
        const rbp = MODULE_BLUEPRINTS[rItem.archetypeId];
        if (!rbp || rbp.link || rbp.ringVolley) continue;
        if (!modifierFitsGun(rItem.archetypeId, gunItem.archetypeId)) continue;
        accumulatePartialModifier(mods, rItem, {
          damageScale: 0.5,
          critScale: 0.5,
          allowFireRate: true,
          allowMulticast: true,
          extraShotBudget: budget,
          utilityScale: 0.5,
        });
      }
    }
  };
  let activeCarriers: CastNode[] = [];
  let currentBlock: CastBlock | null = null;
  let gapEffects: { item: ModuleItem; slotIndex: number }[] = [];
  let pendingOpenCircuit: { slotIndex: number; power: number } | null = null;
  let pendingTrigger: {
    slotIndex: number;
    type: TriggerType;
    powerMult: number;
    carrierCritBonus: number;
    carrierBounceBonus: number;
    fanOut: number;
    branchPower: number;
    rejoin: boolean;
    handMeDownBonusPerSpare: number;
    openCircuitPower?: number;
    fired: CastNode[];
  } | null = null;
  let currentBlockSlots: number[] = [];

  const weldedRelayActive = retrofits.includes('welded_free_relay');

  // Lone Wolf: with only one gun in the barrel, the nearest filled modifier/multicast before it counts twice.
  let loneWolfSlot: number | undefined;
  if (allowLoneWolf && relics.has('lone_wolf')) {
    const gunIndices = workingEntries
      .map((e, idx) => (e.item.kind === 'projectile' ? idx : -1))
      .filter((idx) => idx >= 0);
    if (gunIndices.length === 1 && gunIndices[0] > 0) {
      const prev = workingEntries[gunIndices[0] - 1];
      const gun = workingEntries[gunIndices[0]];
      if (
        (prev.item.kind === 'modifier' || prev.item.kind === 'multicast') &&
        !MODULE_BLUEPRINTS[prev.item.archetypeId]?.link &&
        modifierFitsGun(prev.item.archetypeId, gun.item.archetypeId)
      ) {
        loneWolfSlot = prev.slotIndex;
      }
    }
  }

  const flushGapEffectsToUnused = (): void => {
    for (const g of gapEffects) unusedSlotIndices.push(g.slotIndex);
    gapEffects = [];
  };

  const countGunsBeforeNextTrigger = (fromIdx: number): number => {
    let guns = 0;
    for (let j = fromIdx; j < workingEntries.length; j += 1) {
      const k = workingEntries[j].item.kind;
      if (k === 'trigger') break;
      if (k === 'projectile') guns += 1;
    }
    return guns;
  };

  const forkedTriggerActive = retrofits.includes('forked_trigger');

  const resolveGapEffects = (
    entryIdx: number,
    nextNode: CastNode,
    hasTriggerLink: boolean,
    nextModDamageBonus: number
  ): {
    activeSlots: number[];
    handMeDownBonus: number;
    alternator?: { stepBonus: number; maxBonus: number };
  } => {
    const activeSlots: number[] = [];
    let handMeDownBonus = 0;
    let alternator: { stepBonus: number; maxBonus: number } | undefined;
    for (const { item: gItem, slotIndex: gSlot } of gapEffects) {
      if (gItem.archetypeId === 'counterweight') {
        // An Alternator pair waits for its slower gun anyway, so the lost shots would cost nothing.
        if (gapEffects.some((g) => g.item.archetypeId === 'alternator') && !hasTriggerLink) {
          unusedSlotIndices.push(gSlot);
          continue;
        }
        for (const carrier of activeCarriers) {
          carrier.fireIntervalSec *= 2;
        }
        nextNode.damage *= gItem.upgraded ? 2.2 : 1.8;
        activeSlots.push(gSlot);
      } else if (gItem.archetypeId === 'y_pipe') {
        const gunsAhead = countGunsBeforeNextTrigger(entryIdx);
        if (pendingTrigger && pendingTrigger.fired.length === 0 && gunsAhead >= 2) {
          if (forkedTriggerActive) {
            pendingTrigger.fanOut = gunsAhead;
            pendingTrigger.branchPower = gItem.upgraded ? 0.85 : 0.75;
          } else {
            pendingTrigger.fanOut = 2;
            pendingTrigger.branchPower = gItem.upgraded ? 0.75 : 0.6;
          }
          pendingTrigger.rejoin = true;
          activeSlots.push(gSlot);
        } else {
          unusedSlotIndices.push(gSlot);
        }
      } else if (gItem.archetypeId === 'hand_me_down') {
        if (hasTriggerLink) {
          handMeDownBonus += gItem.upgraded ? 0.18 : 0.12;
          activeSlots.push(gSlot);
        } else {
          unusedSlotIndices.push(gSlot);
        }
      } else if (gItem.archetypeId === 'funnel') {
        let dropped = 0;
        for (const carrier of activeCarriers) {
          if (carrier.count > 1) {
            dropped += carrier.count - 1;
            carrier.count = 1;
          }
        }
        const perShot = gItem.upgraded ? 0.35 : 0.25;
        const cap = gItem.upgraded ? 1.05 : 0.75;
        if (dropped > 0) {
          nextNode.damage *= 1 + Math.min(cap, dropped * perShot);
        }
        activeSlots.push(gSlot);
      } else if (gItem.archetypeId === 'crossfeed') {
        const nextOwn = getNodeElements(nextNode);
        const carriers = activeCarriers.map(getNodeElements);
        addNodeElements(nextNode, {
          ignite: carriers.some((c) => c.ignite),
          rime: Math.max(0, ...carriers.map((c) => c.rime)),
          acid: Math.max(0, ...carriers.map((c) => c.acid)),
          charge: carriers.some((c) => c.charge),
          chainTargets: Math.max(0, ...carriers.map((c) => c.chainTargets)),
        });
        if (gItem.upgraded) for (const carrier of activeCarriers) addNodeElements(carrier, nextOwn);
        activeSlots.push(gSlot);
      } else if (gItem.archetypeId === 'chain_letter') {
        if (nextNode.depth > 0) {
          const perTrig = gItem.upgraded ? 0.65 : 0.5;
          const baseRatio = Math.max(0.1, 1 + nextModDamageBonus);
          nextNode.damage = (nextNode.damage / baseRatio) * (baseRatio + nextNode.depth * perTrig);
          activeSlots.push(gSlot);
        } else {
          unusedSlotIndices.push(gSlot);
        }
      } else if (gItem.archetypeId === 'alternator') {
        if (!hasTriggerLink && currentBlock && activeCarriers.length > 0) {
          alternator = {
            stepBonus: gItem.upgraded ? 0.1 : 0.08,
            maxBonus: gItem.upgraded ? 0.6 : 0.4,
          };
          activeSlots.push(gSlot);
        } else {
          unusedSlotIndices.push(gSlot);
        }
      } else {
        unusedSlotIndices.push(gSlot);
      }
    }
    return { activeSlots, handMeDownBonus, alternator };
  };

  for (let i = 0; i < workingEntries.length; i += 1) {
    const { slotIndex, item } = workingEntries[i];

    if (item.kind === 'modifier' || item.kind === 'multicast') {
      const nextGun = workingEntries.find((e, at) => at > i && e.item.kind === 'projectile')?.item;
      const bp = MODULE_BLUEPRINTS[item.archetypeId];
      // Link cards sit in the gap between two guns and take effect when the next gun closes the gap.
      if (bp.link) {
        if (activeCarriers.length === 0 || !nextGun) {
          unusedSlotIndices.push(slotIndex);
          continue;
        }
        gapEffects.push({ item, slotIndex });
        continue;
      }
      if (nextGun && !modifierFitsGun(item.archetypeId, nextGun.archetypeId)) {
        unusedSlotIndices.push(slotIndex);
        continue;
      }
      // Orbit Gimbal between two guns links them. Anywhere else the next gun circles the plane.
      if (
        bp.orbits &&
        nextGun &&
        !pendingTrigger &&
        activeCarriers.length > 0 &&
        activeCarriers.some((c) => hasFlyingShot(c.archetypeId))
      ) {
        pendingTrigger = {
          slotIndex,
          type: 'orbit',
          powerMult:
            (item.upgraded ? bp.upgradedTriggerPowerMult : bp.triggerPowerMult)! *
            (relics.has('shrapnel_fuse') ? 1.2 : 1),
          carrierCritBonus: 0,
          carrierBounceBonus: 0,
          fanOut: 1,
          branchPower: 1,
          rejoin: false,
          handMeDownBonusPerSpare: 0,
          fired: [],
        };
        pendingMods.orbits = true;
        currentBlockSlots.push(slotIndex);
        continue;
      }
      // Copy Press (rare): copies the modifier/multicast immediately to its left (never triggers, guns, or rares).
      if (item.archetypeId === 'copy_press') {
        const left = i > 0 ? workingEntries[i - 1] : null;
        const leftBp = left ? MODULE_BLUEPRINTS[left.item.archetypeId] : null;
        if (
          left &&
          leftBp &&
          (left.item.kind === 'modifier' || left.item.kind === 'multicast') &&
          !leftBp.rare &&
          !leftBp.link
        ) {
          const copied = { ...left.item, upgraded: item.upgraded };
          accumulateModifier(pendingMods, copied, slotIndex);
          pendingOwnMods.push({ slotIndex, item: copied });
        } else {
          unusedSlotIndices.push(slotIndex);
        }
        continue;
      }
      // Open Circuit (rare): the next On-Hit link ignores recharge at 50% (65% upgraded) power.
      if (item.archetypeId === 'open_circuit') {
        pendingOpenCircuit = { slotIndex, power: item.upgraded ? 0.65 : 0.5 };
        continue;
      }
      accumulateModifier(pendingMods, item, slotIndex);
      pendingOwnMods.push({ slotIndex, item });
      if (slotIndex === doubleStampedSlot) {
        accumulateModifier(pendingMods, item, slotIndex, false, SECOND_COPY_SCALE);
      } else if (slotIndex === loneWolfSlot) {
        accumulateModifier(pendingMods, item, slotIndex, false, SECOND_COPY_SCALE);
      }
      continue;
    }

    if (item.kind === 'trigger') {
      if (activeCarriers.length === 0 || pendingTrigger) {
        unwiredTriggerIndices.push(slotIndex);
        continue;
      }
      const bp = MODULE_BLUEPRINTS[item.archetypeId];
      if (!activeCarriers.some((c) => triggerFitsGun(item.archetypeId, c.archetypeId))) {
        unwiredTriggerIndices.push(slotIndex);
        continue;
      }
      const up = item.upgraded;
      let powerMult = up
        ? (bp.upgradedTriggerPowerMult ?? bp.triggerPowerMult ?? 1)
        : (bp.triggerPowerMult ?? 0.85);
      const ench = enchantments[slotIndex];
      if (ench?.id === 'frictionless_relay' && powerMult < 1) {
        powerMult = 1.0;
      }
      if (relics.has('shrapnel_fuse')) {
        powerMult *= 1.2;
      }
      const forkedGuns = forkedTriggerActive ? countGunsBeforeNextTrigger(i + 1) : 1;
      const trigType = bp.triggerType ?? 'on_hit';
      const ocPower =
        trigType === 'on_hit' && pendingOpenCircuit ? pendingOpenCircuit.power : undefined;
      if (ocPower !== undefined && pendingOpenCircuit) {
        currentBlockSlots.push(pendingOpenCircuit.slotIndex);
        pendingOpenCircuit = null;
      }
      pendingTrigger = {
        slotIndex,
        type: trigType,
        powerMult,
        carrierCritBonus:
          item.archetypeId === 'on_crit_trigger' ? (up ? 0.15 : 0.08) : 0,
        carrierBounceBonus:
          item.archetypeId === 'on_bounce_trigger' ? (up ? 2 : 1) : 0,
        fanOut: forkedGuns >= 2 ? forkedGuns : 1,
        branchPower: forkedGuns >= 2 ? 0.75 : 1,
        rejoin: false,
        handMeDownBonusPerSpare: 0,
        ...(ocPower !== undefined ? { openCircuitPower: ocPower } : {}),
        fired: [],
      };
      currentBlockSlots.push(slotIndex);
      continue;
    }

    // Projectile module
    const weldedCarrier = weldedRelayActive && !pendingTrigger
      ? activeCarriers.find((c) => c.sourceSlotIndex === 1) ?? null
      : null;
    const isWeldedAutoLink = weldedCarrier !== null && slotIndex === 2;

    if (isWeldedAutoLink && weldedCarrier) {
      augmentModsForGun(pendingMods, i, item, false, [weldedCarrier]);
      const node = buildCastNode(
        item,
        slotIndex,
        pendingMods,
        enchantments[slotIndex],
        relics,
        globalFireRateMult,
        spreadReductionMult,
        weldedCarrier.depth + 1
      );
      applyPostBuildRetrofits(node, slotIndex);
      ownModsByNode.set(node, pendingOwnMods);
      const gap = resolveGapEffects(i, node, true, pendingMods.damageBonus);
      if (currentBlock && currentBlock.rootNodes.length > 0) {
        currentBlock.fireIntervalSec = currentBlock.rootNodes[0].fireIntervalSec;
      }
      const binding: TriggerBinding = {
        type: 'on_hit',
        event: 'onHit',
        sourceSlotIndex: 1,
        payload: node,
        powerMult: relics.has('shrapnel_fuse') ? 1.2 : 1.0,
        ...(gap.handMeDownBonus > 0 ? { handMeDownBonusPerSpare: gap.handMeDownBonus } : {}),
      };
      weldedCarrier.triggers.push(binding);
      currentBlockSlots.push(...pendingMods.slotIndices, ...gap.activeSlots, slotIndex);
      activeCarriers = [node];
      gapEffects = [];
      pendingMods = createMods();
      pendingOwnMods = [];
      continue;
    }

    if (pendingTrigger && activeCarriers.length > 0) {
      if (pendingTrigger.fired.length === 0) {
        for (const carrier of activeCarriers) {
          if (pendingTrigger.carrierCritBonus > 0) {
            carrier.critChance = Math.min(
              0.95,
              carrier.critChance + pendingTrigger.carrierCritBonus
            );
          }
          if (pendingTrigger.carrierBounceBonus > 0) {
            carrier.bounces += pendingTrigger.carrierBounceBonus;
          }
        }
      }
      const nextDepth = Math.max(...activeCarriers.map((c) => c.depth)) + 1;
      augmentModsForGun(pendingMods, i, item, false, activeCarriers);
      const payloadNode = buildCastNode(
        item,
        slotIndex,
        pendingMods,
        enchantments[slotIndex],
        relics,
        globalFireRateMult,
        spreadReductionMult,
        nextDepth
      );
      applyPostBuildRetrofits(payloadNode, slotIndex);
      ownModsByNode.set(payloadNode, pendingOwnMods);
      const gap = resolveGapEffects(i, payloadNode, true, pendingMods.damageBonus);
      if (gap.handMeDownBonus > 0) {
        pendingTrigger.handMeDownBonusPerSpare += gap.handMeDownBonus;
      }
      const effectivePower = pendingTrigger.powerMult * pendingTrigger.branchPower;
      payloadNode.damage *= effectivePower;
      const binding: TriggerBinding = {
        type: pendingTrigger.type,
        event: TRIGGER_TO_LEGACY_EVENT[pendingTrigger.type],
        sourceSlotIndex: pendingTrigger.slotIndex,
        payload: payloadNode,
        powerMult: effectivePower,
        ...(pendingTrigger.handMeDownBonusPerSpare > 0
          ? { handMeDownBonusPerSpare: pendingTrigger.handMeDownBonusPerSpare }
          : {}),
        ...(pendingTrigger.slotIndex === doubleStampedSlot ? { doubleStampedTrigger: true } : {}),
        ...(pendingTrigger.openCircuitPower !== undefined
          ? { openCircuitPower: pendingTrigger.openCircuitPower }
          : {}),
      };
      for (const carrier of activeCarriers) {
        carrier.triggers.push(binding);
      }
      currentBlockSlots.push(...pendingMods.slotIndices, ...gap.activeSlots, slotIndex);
      pendingTrigger.fired.push(payloadNode);
      if (currentBlock && currentBlock.rootNodes.length > 0 && !currentBlock.alternatorStepBonus) {
        currentBlock.fireIntervalSec = currentBlock.rootNodes[0].fireIntervalSec;
      }
      if (pendingTrigger.fired.length >= pendingTrigger.fanOut) {
        activeCarriers = pendingTrigger.rejoin ? [...pendingTrigger.fired] : [payloadNode];
        pendingTrigger = null;
      }
      gapEffects = [];
      pendingMods = createMods();
      pendingOwnMods = [];
      continue;
    }

    // New independent root cast block
    augmentModsForGun(pendingMods, i, item, true, []);
    const rootNode = buildCastNode(
      item,
      slotIndex,
      pendingMods,
      enchantments[slotIndex],
      relics,
      globalFireRateMult,
      spreadReductionMult,
      0
    );
    applyPostBuildRetrofits(rootNode, slotIndex);
    ownModsByNode.set(rootNode, pendingOwnMods);
    const gap =
      activeCarriers.length > 0
        ? resolveGapEffects(i, rootNode, false, pendingMods.damageBonus)
        : { activeSlots: [], handMeDownBonus: 0, alternator: undefined };
    if (currentBlock && currentBlock.rootNodes.length > 0) {
      currentBlock.fireIntervalSec = currentBlock.rootNodes[0].fireIntervalSec;
    }
    const blockSlotIndices = [...pendingMods.slotIndices, ...gap.activeSlots, slotIndex];
    const block: CastBlock = {
      blockIndex: blocks.length,
      rootNodes: [rootNode],
      fireIntervalSec: rootNode.fireIntervalSec,
      slotIndices: blockSlotIndices,
    };
    if (gap.alternator && currentBlock) {
      const halfReload = Math.max(
        0.14,
        Math.max(currentBlock.fireIntervalSec, rootNode.fireIntervalSec) / 2
      );
      currentBlock.fireIntervalSec = halfReload;
      block.fireIntervalSec = halfReload;
      currentBlock.alternatorStepBonus = gap.alternator.stepBonus;
      currentBlock.alternatorMaxBonus = gap.alternator.maxBonus;
      block.alternatorStepBonus = gap.alternator.stepBonus;
      block.alternatorMaxBonus = gap.alternator.maxBonus;
      activeCarriers = [...activeCarriers, rootNode];
    } else {
      activeCarriers = [rootNode];
    }
    blocks.push(block);
    currentBlock = block;
    currentBlockSlots = blockSlotIndices;
    gapEffects = [];
    pendingMods = createMods();
    pendingOwnMods = [];
  }

  // Flag trailing unwired trigger, link cards, or trailing unused modifiers
  if (pendingTrigger && pendingTrigger.fired.length === 0) {
    unwiredTriggerIndices.push(pendingTrigger.slotIndex);
  }
  if (pendingOpenCircuit) {
    unusedSlotIndices.push(pendingOpenCircuit.slotIndex);
  }
  flushGapEffectsToUnused();
  for (const idx of pendingMods.slotIndices) {
    if (idx === master?.slotIndex && blocks.length > 0) continue;
    if (twoWayUsedSlots.has(idx)) continue;
    unusedSlotIndices.push(idx);
  }

  return { blocks, unusedSlotIndices, unwiredTriggerIndices, doubledSlotIndex: loneWolfSlot };
}

/** Share of a chaining shot's hit that arcs back into the target when no second enemy is in range. */
const CORRODED_MAX_STACKS = 5;
/** How often one carrier shot fires a recharging link. A foe is fully Chilled for most of a fight. */
export const RECHARGING_LINK_RATE = {
  on_hit: 0.85,
  on_expire: 0.7,
  in_flight: 1.5,
  orbit: 1,
  on_bounce: 1.3,
  on_shatter: 0.65,
};
/** Full-power hits one boomerang shot is worth against a single target. */
const BOOMERANG_EXPECTED_HITS = 1.4;

export interface LinkPowerStats {
  recharges: boolean;
  /** Expected trigger activations in one full barrel cycle. */
  hitsPerCycle: number;
  /** Summed power of all trigger activations in one barrel cycle. */
  totalPower: number;
  /** Average power per activation (0..1). Always 1 for non-recharging links. */
  avgPower: number;
  /** Average seconds between activations hitting this link. */
  hitIntervalSec: number;
  /** Seconds the payload needs to recharge to full power (0 for non-recharging links). */
  rechargeSec: number;
}

/**
 * Single source of truth for link activation counts and average recharge power, shared by
 * `estimateNodeCycleDamage` and the dock's link gauge (`getLinkPower`).
 */
export function computeLinkPowerStats(
  carrier: CastNode,
  binding: TriggerBinding,
  cycleSec: number,
  carrierCasts = 1
): LinkPowerStats {
  if (binding.openCircuitPower !== undefined) {
    const hitsPerCycle =
      carrierCasts * carrier.count * carrier.burstRepeats * RECHARGING_LINK_RATE.on_hit;
    return {
      recharges: false,
      hitsPerCycle,
      totalPower: hitsPerCycle * binding.openCircuitPower,
      avgPower: binding.openCircuitPower,
      hitIntervalSec: hitsPerCycle > 0 ? cycleSec / hitsPerCycle : cycleSec,
      rechargeSec: 0,
    };
  }
  if (isRechargingTrigger(binding.type)) {
    const hitsPerCycle = carrierCasts * carrier.count * carrier.burstRepeats * RECHARGING_LINK_RATE[binding.type];
    const rechargeSec = relayRechargeSec(binding.payload.fireIntervalSec);
    const recharged = cycleSec / rechargeSec;
    const totalPower = Math.min(hitsPerCycle, Math.max(hitsPerCycle * relayMinPower(binding.type), recharged));
    const avgPower = hitsPerCycle > 0 ? totalPower / hitsPerCycle : 1;
    const hitIntervalSec = hitsPerCycle > 0 ? cycleSec / hitsPerCycle : cycleSec;
    return {
      recharges: true,
      hitsPerCycle,
      totalPower,
      avgPower,
      hitIntervalSec,
      rechargeSec,
    };
  }
  const procChance =
    binding.type === 'on_crit'
      ? Math.min(0.85, carrier.critChance * Math.min(3, carrier.count))
      : binding.type === 'on_kill'
      ? 0.35
      : 0.7;
  const hitsPerCycle = carrierCasts * procChance;
  return {
    recharges: false,
    hitsPerCycle,
    totalPower: hitsPerCycle,
    avgPower: 1,
    hitIntervalSec: hitsPerCycle > 0 ? cycleSec / hitsPerCycle : cycleSec,
    rechargeSec: 0,
  };
}

/**
 * Expected damage over one barrel cycle of `cycleSec`, counting any shared payload node once
 * with the combined hits of all carriers that trigger it.
 */
function estimateNodeCycleDamage(
  root: CastNode,
  cycleSec: number,
  rootCasts = 1,
  rootPower = rootCasts
): number {
  // Collect all reachable nodes ordered by depth so every carrier is processed before its payload.
  const byDepth = new Map<number, Set<CastNode>>();
  const queue: CastNode[] = [root];
  const seen = new Set<CastNode>([root]);
  while (queue.length > 0) {
    const n = queue.shift()!;
    let bucket = byDepth.get(n.depth);
    if (!bucket) {
      bucket = new Set<CastNode>();
      byDepth.set(n.depth, bucket);
    }
    bucket.add(n);
    if (n.depth >= MAX_CHAIN_DEPTH) continue;
    for (const t of n.triggers) {
      if (!seen.has(t.payload)) {
        seen.add(t.payload);
        queue.push(t.payload);
      }
    }
  }

  interface NodeAcc {
    casts: number;
    power: number;
    rechargingHits: number;
    rechargingMinPower: number;
    nonRechargingPower: number;
    handMeDownMultSum: number;
    handMeDownWeight: number;
  }

  const acc = new Map<CastNode, NodeAcc>();
  acc.set(root, {
    casts: rootCasts,
    power: rootPower,
    rechargingHits: 0,
    rechargingMinPower: 1,
    nonRechargingPower: 0,
    handMeDownMultSum: 1,
    handMeDownWeight: 1,
  });

  let total = 0;
  const depths = [...byDepth.keys()].sort((a, b) => a - b);
  for (const depth of depths) {
    for (const node of byDepth.get(depth)!) {
      const state = acc.get(node);
      if (!state) continue;
      let nodeCasts = state.casts;
      let nodePower = state.power;
      if (node !== root) {
        const recharged = cycleSec / relayRechargeSec(node.fireIntervalSec);
        const rechPower =
          state.rechargingHits > 0
            ? Math.min(
                state.rechargingHits,
                Math.max(state.rechargingHits * state.rechargingMinPower, recharged)
              )
            : 0;
        nodePower = rechPower + state.nonRechargingPower;
        nodeCasts = state.rechargingHits + state.nonRechargingPower;
      }

      const critFactor = 1 + node.critChance * (node.critMult - 1);
      const throws = node.boomerangTurns > 0 ? BOOMERANG_EXPECTED_HITS : 1;
      const spareMult =
        state.handMeDownWeight > 0 ? state.handMeDownMultSum / state.handMeDownWeight : 1;
      total +=
        node.damage * node.count * node.burstRepeats * critFactor * nodePower * throws * spareMult;

      if (depth >= MAX_CHAIN_DEPTH || node.triggers.length === 0) continue;
      for (const t of node.triggers) {
        const stats = computeLinkPowerStats(node, t, cycleSec, nodeCasts);
        let child = acc.get(t.payload);
        if (!child) {
          child = {
            casts: 0,
            power: 0,
            rechargingHits: 0,
            rechargingMinPower: 1,
            nonRechargingPower: 0,
            handMeDownMultSum: 0,
            handMeDownWeight: 0,
          };
          acc.set(t.payload, child);
        }
        const expectedSpare = Math.min(8, node.pierce + node.bounces) * 0.75;
        const hmdMult = t.handMeDownBonusPerSpare
          ? 1 + expectedSpare * t.handMeDownBonusPerSpare
          : 1;
        const w = Math.max(0.01, stats.hitsPerCycle);
        child.handMeDownMultSum += hmdMult * w;
        child.handMeDownWeight += w;
        if (stats.recharges) {
          child.rechargingHits += stats.hitsPerCycle;
          child.rechargingMinPower = Math.min(child.rechargingMinPower, relayMinPower(t.type));
        } else {
          child.nonRechargingPower += stats.totalPower;
        }
      }
    }
  }
  return total;
}

/**
 * Chaff that sets off nothing guards the plane next to the other guns instead of taking a turn from
 * them. With a link it takes turns, or a big payload would fire for free.
 */
function markAlongside(blocks: CastBlock[]): void {
  const canFireAlongside = (b: CastBlock) =>
    !b.alternatorStepBonus && b.rootNodes.every((r) => r.isChaff && r.triggers.length === 0);
  if (blocks.every(canFireAlongside)) return;
  for (const b of blocks) if (canFireAlongside(b)) b.alongside = true;
}

/** Seconds until every gun that takes turns has fired once. */
export function getTurnCycleSec(blocks: CastBlock[]): number {
  return blocks.reduce((sum, b) => (b.alongside ? sum : sum + b.fireIntervalSec), 0);
}

/** First slot of Barrel B when Twin Breech Split cuts the barrel in two. */
export function twinBreechSplitAt(slotCount: number): number {
  return Math.ceil(slotCount / 2);
}

export function compileBarrelPlan(
  barrel: BarrelState,
  relicIds: readonly RelicId[] = [],
  spreadReductionMult = 1.0
) {
  const relics = new Set<RelicId>(relicIds);
  let filledSlots = 0;
  const entries: IndexedSlot[] = [];
  for (let i = 0; i < barrel.slotCount; i += 1) {
    const item = barrel.slots[i];
    if (item) {
      filledSlots += 1;
      entries.push({ slotIndex: i, item });
    }
  }
  const emptySlots = Math.max(0, barrel.slotCount - filledSlots);

  // Global fire-rate bonuses (Hairpin Capacitor relic, Overclocked Barrel retrofit)
  let globalFireRateMult = 1.0;
  if (relics.has('hairpin_capacitor') && emptySlots > 0) {
    globalFireRateMult *= 1 + emptySlots * 0.08;
  }
  if (barrel.retrofits.includes('overclocked_barrel')) {
    globalFireRateMult *= 1.25;
  }
  if (barrel.retrofits.includes('long_breech')) {
    globalFireRateMult *= LONG_BREECH_RATE_MULT;
  }
  if (barrel.retrofits.includes('roll_dump')) {
    globalFireRateMult *= 0.65;
  }

  const hasTwinBreechSplit = barrel.retrofits.includes('twin_breech_split');
  const totalBarrelGuns = entries.filter((e) => e.item.kind === 'projectile').length;
  const allowLoneWolf = totalBarrelGuns === 1;
  let blocks: CastBlock[] = [];
  let unusedSlotIndices: number[] = [];
  let unwiredTriggerIndices: number[] = [];
  let doubledSlotIndex: number | undefined;

  if (hasTwinBreechSplit) {
    const mid = twinBreechSplitAt(barrel.slotCount);
    const leftEntries = entries.filter((e) => e.slotIndex < mid);
    const rightEntries = entries.filter((e) => e.slotIndex >= mid);
    const left = compileSequence(
      leftEntries,
      barrel.enchantments,
      relics,
      barrel.retrofits,
      globalFireRateMult,
      spreadReductionMult,
      allowLoneWolf,
      barrel.reserve,
      barrel.retrofitSlots
    );
    const right = compileSequence(
      rightEntries,
      barrel.enchantments,
      relics,
      barrel.retrofits,
      globalFireRateMult,
      spreadReductionMult,
      allowLoneWolf,
      barrel.reserve,
      barrel.retrofitSlots
    );
    doubledSlotIndex = left.doubledSlotIndex ?? right.doubledSlotIndex;
    const maxLen = Math.max(left.blocks.length, right.blocks.length);
    for (let i = 0; i < maxLen; i += 1) {
      const lb = left.blocks[i];
      const rb = right.blocks[i];
      const roots: CastNode[] = [
        ...(lb ? lb.rootNodes : []),
        ...(rb ? rb.rootNodes : []),
      ];
      if (roots.length === 0) continue;
      const interval = Math.max(
        0.14,
        Math.max(lb?.fireIntervalSec ?? 0, rb?.fireIntervalSec ?? 0)
      );
      blocks.push({
        blockIndex: blocks.length,
        rootNodes: roots,
        fireIntervalSec: interval,
        slotIndices: [
          ...(lb ? lb.slotIndices : []),
          ...(rb ? rb.slotIndices : []),
        ],
      });
    }
    unusedSlotIndices = [...left.unusedSlotIndices, ...right.unusedSlotIndices];
    unwiredTriggerIndices = [
      ...left.unwiredTriggerIndices,
      ...right.unwiredTriggerIndices,
    ];
  } else {
    const compiled = compileSequence(
      entries,
      barrel.enchantments,
      relics,
      barrel.retrofits,
      globalFireRateMult,
      spreadReductionMult,
      allowLoneWolf,
      barrel.reserve,
      barrel.retrofitSlots
    );
    blocks = compiled.blocks;
    unusedSlotIndices = compiled.unusedSlotIndices;
    unwiredTriggerIndices = compiled.unwiredTriggerIndices;
    doubledSlotIndex = compiled.doubledSlotIndex;
  }

  // Clockwork Wingman retrofit: move the chosen gun chain to an autonomous drone at 80% power
  // (min reload 0.35s). Never takes the only chain off the plane.
  let wingmanNode: CastNode | undefined;
  if (barrel.retrofits.includes('clockwork_wingman') && blocks.length >= 2) {
    const targetSlot = barrel.retrofitSlots?.clockwork_wingman;
    let wingBlockIdx =
      targetSlot !== undefined
        ? blocks.findIndex(
            (b) =>
              b.rootNodes.some((r) => r.sourceSlotIndex === targetSlot) ||
              b.slotIndices.includes(targetSlot)
          )
        : -1;
    if (wingBlockIdx < 0) wingBlockIdx = blocks.length - 1;
    const [removed] = blocks.splice(wingBlockIdx, 1);
    const root = removed?.rootNodes[0];
    if (root) {
      root.damage *= 0.8;
      root.fireIntervalSec = Math.max(0.35, root.fireIntervalSec);
      wingmanNode = root;
    }
    // The gun left behind by half an Alternator pair has nobody to take turns with.
    if (removed?.alternatorStepBonus) {
      let runStart = wingBlockIdx;
      while (runStart > 0 && blocks[runStart - 1].alternatorStepBonus) runStart -= 1;
      const isFirstOfPair = (wingBlockIdx - runStart) % 2 === 0;
      const partner = blocks[isFirstOfPair ? wingBlockIdx : wingBlockIdx - 1];
      partner.alternatorStepBonus = undefined;
      partner.alternatorMaxBonus = undefined;
      partner.fireIntervalSec = partner.rootNodes[0].fireIntervalSec;
    }
    blocks.forEach((b, idx) => {
      b.blockIndex = idx;
    });
  }

  markAlongside(blocks);
  const alongside = blocks.filter((b) => b.alongside);
  if (alongside.length > 0) blocks = blocks.filter((b) => !b.alongside);

  // Full Salvo retrofit: all alternating chains fire together at longest reload +25%.
  // With no triggers in the barrel, +20% damage.
  if (barrel.retrofits.includes('full_salvo') && !hasTwinBreechSplit && blocks.length >= 2) {
    // From the guns, not the blocks: an Alternator halves the waits of its pair.
    const longestInterval = Math.max(...blocks.flatMap((b) => b.rootNodes.map((r) => r.fireIntervalSec)));
    const hasAnyTrigger = entries.some((e) => e.item.kind === 'trigger');
    const mergedRoots = blocks.flatMap((b) => b.rootNodes);
    if (!hasAnyTrigger) {
      for (const r of mergedRoots) r.damage *= 1.2;
    }
    const altBlock = blocks.find((b) => b.alternatorStepBonus && b.alternatorMaxBonus);
    blocks = [
      {
        blockIndex: 0,
        rootNodes: mergedRoots,
        fireIntervalSec: Math.max(0.14, longestInterval * 1.25),
        slotIndices: blocks.flatMap((b) => b.slotIndices),
        ...(altBlock
          ? {
              alternatorStepBonus: altBlock.alternatorStepBonus,
              alternatorMaxBonus: altBlock.alternatorMaxBonus,
            }
          : {}),
      },
    ];
  }

  if (alongside.length > 0) {
    blocks = [...blocks, ...alongside].sort((a, b) => Math.min(...a.slotIndices) - Math.min(...b.slotIndices));
    blocks.forEach((b, idx) => {
      b.blockIndex = idx;
    });
  }

  // Palindrome Feed precompiled reversed blocks
  let reversedBlocks: CastBlock[] = [];
  if (relics.has('palindrome_feed') && entries.length > 0) {
    const reversed = compileSequence(
      [...entries].reverse(),
      barrel.enchantments,
      relics,
      barrel.retrofits,
      globalFireRateMult,
      spreadReductionMult,
      allowLoneWolf,
      barrel.reserve,
      barrel.retrofitSlots
    );
    // Only the turns run backwards: what fires alongside keeps its own clock.
    markAlongside(reversed.blocks);
    reversedBlocks = reversed.blocks.filter((b) => !b.alongside);
  }

  // Wing Guns retrofit: reserve projectiles, bare of the barrel's modifiers and enchantments
  const wingNodes = barrel.retrofits.includes('wing_guns')
    ? barrel.reserve.flatMap((item, i) =>
        // Wing Guns never feed a rare gun, so one in the reserve stays quiet.
        item.kind === 'projectile' && !isLivingGun(item.archetypeId)
          ? [
              buildCastNode(
                item,
                barrel.slotCount + i,
                createBarrelMods(barrel.retrofits),
                undefined,
                relics,
                globalFireRateMult,
                spreadReductionMult,
                0
              ),
            ]
          : []
      )
    : [];

  let estimatedDps = 0;
  if (blocks.length > 0) {
    let totalVolleyDmg = 0;
    const totalCycleSec = getTurnCycleSec(blocks);
    const turns = blocks.filter((b) => !b.alongside);
    for (const b of turns) {
      const altScale = b.alternatorMaxBonus ? 1 + b.alternatorMaxBonus * 0.75 : 1;
      for (const r of b.rootNodes) totalVolleyDmg += estimateNodeCycleDamage(r, totalCycleSec) * altScale;
    }
    for (const n of wingNodes) {
      totalVolleyDmg += estimateNodeCycleDamage(n, totalCycleSec, turns.length / WING_GUNS_EVERY);
    }
    estimatedDps = totalCycleSec > 0 ? totalVolleyDmg / totalCycleSec : 0;
    for (const b of alongside) {
      for (const r of b.rootNodes) estimatedDps += estimateNodeCycleDamage(r, b.fireIntervalSec) / b.fireIntervalSec;
    }
  }
  if (wingmanNode) {
    estimatedDps +=
      estimateNodeCycleDamage(wingmanNode, wingmanNode.fireIntervalSec) /
      Math.max(0.35, wingmanNode.fireIntervalSec);
  }

  return {
    blocks,
    reversedBlocks,
    unusedSlotIndices,
    unwiredTriggerIndices,
    estimatedDps: Math.round(estimatedDps * 10) / 10,
    hasCapacitorBreech: barrel.retrofits.includes('capacitor_breech'),
    hasEchoBreech: barrel.retrofits.includes('echo_breech'),
    hasTwinBreechSplit,
    hasTailGun: barrel.retrofits.includes('tail_gun'),
    wingNodes,
    doubledSlotIndex,
    wingmanNode,
    hasRollDump: barrel.retrofits.includes('roll_dump'),
    hasPinballBreech: barrel.retrofits.includes('pinball_breech'),
  };
}
