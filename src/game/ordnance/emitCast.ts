/**
 * Turns a compiled `CastNode` into live ordnance.
 *
 * Trigger payloads are casts themselves, so this module, the emitters and `cryoStatus` import each
 * other; `MAX_CHAIN_DEPTH` ends the recursion. Keep module-level code here free of calls.
 */
import { soundEngine } from '../audio';
import { MAX_CHAIN_DEPTH } from '../chainCompiler';
import { EnemyUnit, EngineWorldState, PlayerBullet } from '../engineState';
import type { CastNode, TriggerBinding } from '../types';
import type { EmitCastOptions, ResolvedCast } from './castTypes';
import { emitBeams } from './emitBeam';
import { emitBullets } from './emitBullets';
import { emitSirenDrops } from './emitSiren';
import { RELAY_MIN_POWER, spendRelayCharge } from './relayCharge';

export function emitCastNode(
  world: EngineWorldState,
  rawNode: CastNode,
  originX: number,
  originY: number,
  baseAngle: number,
  spreadScale: number,
  ignoreEnemyId: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  options?: EmitCastOptions
): void {
  if (rawNode.depth > MAX_CHAIN_DEPTH) return;

  let node = rawNode;
  if (rawNode.isPrismatic) {
    const phase = world.prismaticVolleyIndex % 4;
    world.prismaticVolleyIndex += 1;
    node = {
      ...rawNode,
      appliesIgnite: phase === 0 ? true : rawNode.appliesIgnite,
      appliesRime: phase === 1 ? Math.max(2, rawNode.appliesRime) : rawNode.appliesRime,
      appliesAcid: phase === 2 ? Math.max(2, rawNode.appliesAcid) : rawNode.appliesAcid,
      appliesCharge: phase === 3 ? true : rawNode.appliesCharge,
      chainTargets: phase === 3 ? Math.max(1, rawNode.chainTargets) : rawNode.chainTargets,
    };
  }

  let resolvedRootShotId = options?.rootShotId ?? 0;
  if (node.depth === 0 && !resolvedRootShotId && !options?.isGhost && !options?.skipRippleQueue) {
    resolvedRootShotId = world.nextRootShotId++;
    world.metrics.rootShotsFired += 1;
    world.metrics.childVolleysByRootShot.set(resolvedRootShotId, 0);
  } else if (node.depth > 0 && resolvedRootShotId > 0) {
    world.metrics.childVolleysByRootShot.set(
      resolvedRootShotId,
      (world.metrics.childVolleysByRootShot.get(resolvedRootShotId) ?? 0) + 1
    );
  }

  // Resolve Anchor Brace (scales with stillness).
  const anchorDmgAdd =
    node.anchorDamageBonus > 0
      ? node.anchorDamageBonus * Math.max(0, Math.min(1, world.player.stillnessRatio))
      : 0;
  const relayPower = options?.relayPower ?? 1;
  const damageScale = (options?.damageScale ?? 1) * relayPower;
  const conditionalDmgMult = (1 + anchorDmgAdd) * damageScale;
  const resolvedCritChance = Math.min(0.92, node.critChance);
  const apexCritMultBonus =
    world.castPlan?.weaponMythicAspectId === 'apex_capacitor' &&
    world.apexCapacitorSurgeTimer > 0
      ? 0.18
      : 0;
  const effectiveCritMult = node.critMult + apexCritMultBonus;
  const effectiveTriggers = options?.suppressTriggers ? [] : node.triggers;
  const refractorActive =
    world.defenseProfile.hasCathedralRefractor &&
    world.player.maxShield > 0 &&
    world.player.shield / world.player.maxShield >= 0.6;
  const resolvedArmorShred =
    node.armorShredMult +
    (refractorActive ? world.defenseProfile.cathedralRefractorArmorShredAdd || 0 : 0);
  const effectiveSpreadScale = spreadScale;

  let requested = options?.singleShotOnly ? 1 : Math.max(1, node.count);
  // Ripple-Feed Twin (Mythic): fires sequential straight twin stream (0.07s stagger, zero auto-tracking)
  if (
    !options?.skipRippleQueue &&
    !options?.singleShotOnly &&
    node.rippleStaggerSec > 0 &&
    requested >= 2 &&
    node.pattern !== 'ring' &&
    node.pattern !== 'wingtip' &&
    world.delayedMythicCasts.length < 16
  ) {
    requested -= 1;
    world.delayedMythicCasts.push({
      delay: node.rippleStaggerSec,
      node,
      spreadScale,
      damageScale,
      suppressTriggers: Boolean(options?.suppressTriggers),
      isGhost: Boolean(options?.isGhost),
      singleShotOnly: true,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: node.depth > 0,
      fixedX: originX,
      fixedY: originY,
      fixedAngle: baseAngle,
      rootShotId: resolvedRootShotId,
      relayPower,
    });
  }
  const totalSpreadRad = ((node.spreadDeg * effectiveSpreadScale) * Math.PI) / 180;
  const fanFloorScale = Math.max(0.28, Math.min(1, node.spreadMult || 1));

  const cast: ResolvedCast = {
    node,
    originX,
    originY,
    baseAngle,
    ignoreEnemyId,
    onEnemyDeath,
    requested,
    totalSpreadRad,
    fanFloorScale,
    conditionalDmgMult,
    resolvedCritChance,
    effectiveCritMult,
    effectiveTriggers,
    resolvedArmorShred,
    resolvedRootShotId,
    isGhost: Boolean(options?.isGhost),
    relayPower,
    orbitCarrier: options?.orbitCarrier ?? null,
  };
  if (node.doubleStampedEcho && !options?.skipDoubleStamp && world.delayedMythicCasts.length < 24) {
    world.delayedMythicCasts.push({
      delay: 0.12,
      node: rawNode,
      spreadScale,
      damageScale: (options?.damageScale ?? 1) * 0.7,
      suppressTriggers: Boolean(options?.suppressTriggers),
      isGhost: Boolean(options?.isGhost),
      singleShotOnly: Boolean(options?.singleShotOnly),
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: node.depth > 0,
      fixedX: originX,
      fixedY: originY,
      fixedAngle: baseAngle,
      rootShotId: resolvedRootShotId,
      relayPower,
      skipDoubleStamp: true,
    });
  }

  if (node.projectileType === 'beam') {
    emitBeams(world, cast);
  } else if (node.projectileType === 'siren') {
    emitSirenDrops(world, cast);
  } else {
    emitBullets(world, cast);
  }
}

const PAYLOAD_BURST_STAGGER_SEC = 0.07;

export function fireTriggerPayload(
  world: EngineWorldState,
  trig: TriggerBinding,
  x: number,
  y: number,
  angle: number,
  ignoreEnemyId: number,
  onEnemyDeath: ((e: EnemyUnit) => void) | undefined,
  rootShotId = 0,
  spare = 0
): void {
  const relayPower = spendRelayCharge(world, trig);
  const handMeDownMult = trig.handMeDownBonusPerSpare
    ? 1 + Math.min(8, Math.max(0, spare)) * trig.handMeDownBonusPerSpare
    : 1;
  const altMult = world.alternatorResetTimer > 0 && world.alternatorBonus > 0 ? 1 + world.alternatorBonus : 1;
  const totalScale = handMeDownMult * altMult;
  emitCastNode(
    world,
    trig.payload,
    x,
    y,
    angle,
    1.0,
    ignoreEnemyId,
    onEnemyDeath,
    { rootShotId, relayPower, damageScale: totalScale }
  );
  if (trig.doubleStampedTrigger && world.delayedMythicCasts.length < 24) {
    world.delayedMythicCasts.push({
      delay: PAYLOAD_BURST_STAGGER_SEC,
      node: trig.payload,
      spreadScale: 1.0,
      damageScale: totalScale * 0.6,
      suppressTriggers: false,
      isGhost: false,
      singleShotOnly: false,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: true,
      fixedX: x,
      fixedY: y,
      fixedAngle: angle,
      rootShotId,
      relayPower,
      skipDoubleStamp: true,
    });
  }
  const repeats = Math.max(1, trig.payload.burstRepeats);
  for (let r = 1; r < repeats; r += 1) {
    world.delayedMythicCasts.push({
      delay: r * PAYLOAD_BURST_STAGGER_SEC,
      node: trig.payload,
      spreadScale: 1.0,
      damageScale: totalScale,
      suppressTriggers: false,
      isGhost: false,
      singleShotOnly: false,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: true,
      fixedX: x,
      fixedY: y,
      fixedAngle: angle,
      rootShotId,
      relayPower,
    });
  }
  soundEngine.playTriggerCascade(trig.payload.depth);
}

/** Orbit Gimbal between two guns: sends the next gun's shots off circling these ones. */
export function launchCarriedOrbiters(
  world: EngineWorldState,
  trig: TriggerBinding,
  carriers: readonly PlayerBullet[],
  onEnemyDeath: ((e: EnemyUnit) => void) | undefined
): void {
  // One charge per volley, shared by its shots. More of them mean more cover, not more damage.
  const relayPower = Math.max(RELAY_MIN_POWER, spendRelayCharge(world, trig) / carriers.length);
  const repeats = Math.max(1, trig.payload.burstRepeats);
  for (const carrier of carriers) {
    emitCastNode(world, trig.payload, carrier.x, carrier.y, carrier.angle, 1.0, -1, onEnemyDeath, {
      rootShotId: carrier.rootShotId,
      relayPower,
      orbitCarrier: carrier,
    });
    for (let r = 1; r < repeats; r += 1) {
      world.delayedMythicCasts.push({
        delay: r * PAYLOAD_BURST_STAGGER_SEC,
        node: trig.payload,
        spreadScale: 1.0,
        damageScale: 1.0,
        suppressTriggers: false,
        isGhost: false,
        singleShotOnly: false,
        originOffsetX: 0,
        originOffsetY: 0,
        fixedOrigin: true,
        fixedX: carrier.x,
        fixedY: carrier.y,
        fixedAngle: carrier.angle,
        rootShotId: carrier.rootShotId,
        relayPower,
        orbitCarrier: carrier,
      });
    }
  }
}

/**
 * Ticks delayed casts (Burst Clock repeats on linked guns, Ripple-Feed sequential twin shots &
 * Twin-Echo ghost volleys) plus Apex Capacitor Overcharge surge timer.
 */
export function updateDelayedMythicCasts(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  if (world.apexCapacitorSurgeTimer > 0) {
    world.apexCapacitorSurgeTimer = Math.max(0, world.apexCapacitorSurgeTimer - dt);
  }
  if (world.delayedMythicCasts.length === 0) return;

  for (let i = world.delayedMythicCasts.length - 1; i >= 0; i -= 1) {
    const entry = world.delayedMythicCasts[i];
    entry.delay -= dt;
    if (entry.delay > 0) continue;
    world.delayedMythicCasts.splice(i, 1);

    if (entry.orbitCarrier && !entry.orbitCarrier.active) continue;

    const p = world.player;
    const originX = entry.orbitCarrier
      ? entry.orbitCarrier.x
      : entry.fixedOrigin
        ? (entry.fixedX ?? p.x)
        : p.x + Math.cos(p.aimAngle) * 20 + entry.originOffsetX;
    const originY = entry.orbitCarrier
      ? entry.orbitCarrier.y
      : entry.fixedOrigin
        ? (entry.fixedY ?? p.y)
        : p.y + Math.sin(p.aimAngle) * 20 + entry.originOffsetY;
    const aimAngle = entry.orbitCarrier
      ? entry.orbitCarrier.angle
      : entry.fixedOrigin
        ? (entry.fixedAngle ?? p.aimAngle)
        : p.aimAngle;

    emitCastNode(
      world,
      entry.node,
      originX,
      originY,
      aimAngle,
      entry.spreadScale,
      -1,
      onEnemyDeath,
      {
        damageScale: entry.damageScale,
        suppressTriggers: entry.suppressTriggers,
        isGhost: entry.isGhost,
        singleShotOnly: entry.singleShotOnly,
        skipRippleQueue: true,
        rootShotId: entry.rootShotId,
        relayPower: entry.relayPower,
        orbitCarrier: entry.orbitCarrier ?? undefined,
        skipDoubleStamp: entry.skipDoubleStamp,
      }
    );
  }
}
