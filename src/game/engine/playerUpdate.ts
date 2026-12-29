/**
 * Player flight, Barrel-Roll dash, aiming, and evolving-barrel auto-fire
 * (docs/FLIGHT_RULES.md, docs/ORDNANCE_RULES.md, docs/RELIC_RULES.md).
 */
import { WING_GUNS_EVERY } from '../chainCompiler';
import { spawnBlastRing, spawnFloatingText } from '../engineState';
import { tickBarrelRoll, tryStartBarrelRoll } from '../flight/barrelRoll';
import { OVERCHARGE_CELL_FIRE_RATE_MULT } from '../flight/inCombatDrops';
import { emitCastNode, updateDelayedMythicCasts } from '../ordnance/emitCast';
import { updateLivingWeapons } from '../ordnance/livingWeapons';
import { updateClockworkWingman } from '../ordnance/wingman';
import type { CastNode, CastPlan } from '../types';
import type { EngineWorldState } from '../world/worldTypes';
import { getGunRate } from './flightSky';
import type { EngineRuntime } from './runtime';

const BASE_CRUISE_SPEED = 310;
const TAIL_GUN_POWER = 0.5;

/** Burst Clock repeats, 0.07s apart. */
function queueBurstRepeats(w: EngineWorldState, node: CastNode, damageScale: number, rootShotId: number): void {
  for (let r = 1; r < node.burstRepeats; r += 1) {
    w.delayedMythicCasts.push({
      delay: r * 0.07,
      node,
      spreadScale: 1.0,
      damageScale,
      suppressTriggers: false,
      isGhost: false,
      singleShotOnly: false,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: false,
      rootShotId,
    });
  }
}

/** Guns that take no turns fire together, as often as the slowest of them. */
function fireAlongside(rt: EngineRuntime, plan: CastPlan, dt: number): void {
  const w = rt.world;
  const p = w.player;
  p.alongsideTimer -= dt;
  if (p.alongsideTimer > 0) return;
  const x = p.x + Math.cos(p.aimAngle) * 20;
  const y = p.y + Math.sin(p.aimAngle) * 20;
  for (const block of plan.blocks) {
    if (!block.alongside) continue;
    p.alongsideTimer = Math.max(p.alongsideTimer, block.fireIntervalSec);
    for (const node of block.rootNodes) {
      const rootShotId = w.nextRootShotId;
      emitCastNode(w, node, x, y, p.aimAngle, 1.0, -1, rt.onEnemyDeath);
      queueBurstRepeats(w, node, 1, rootShotId);
    }
  }
}

export function updatePlayer(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;
  const def = w.defenseProfile;

  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  if (p.shieldFlash > 0) p.shieldFlash = Math.max(0, p.shieldFlash - dt);
  if (p.recoilTimer > 0) p.recoilTimer = Math.max(0, p.recoilTimer - dt);
  if (p.skimFlutterTimer > 0) p.skimFlutterTimer = Math.max(0, p.skimFlutterTimer - dt);
  if (p.chaffSpeedTimer > 0) p.chaffSpeedTimer = Math.max(0, p.chaffSpeedTimer - dt);
  if (p.staticSiphonIcd > 0) p.staticSiphonIcd = Math.max(0, p.staticSiphonIcd - dt);
  if (w.overchargeCellTimer > 0) {
    w.overchargeCellTimer = Math.max(0, w.overchargeCellTimer - dt);
  }

  p.propAngle += dt * 42;
  p.scarfPhase += dt * 11;

  const { moveX, moveY } = rt.input.computeMovement();
  const dash = rt.input.consumeDashInput();

  tryStartBarrelRoll(
    w,
    {
      moveX: dash.dirX ?? moveX,
      moveY: dash.dirY ?? moveY,
      pressedDash: dash.pressed,
    },
    rt.onEnemyDeath
  );
  tickBarrelRoll(w, dt, rt.onEnemyDeath);

  if (p.dashTimer > 0) {
    p.vx = p.dashDirX * def.dashSpeed;
    p.vy = p.dashDirY * def.dashSpeed;
  } else {
    const chaffBoost = p.chaffSpeedTimer > 0 ? 1.25 : 1.0;
    const tailwindBoost = (w.stormfrontSlalom?.tailwindTimer ?? 0) > 0 ? 1.22 : 1.0;
    const webMult = p.webSlowed ? p.webSlowMult : 1.0;
    const speed = BASE_CRUISE_SPEED * def.moveSpeedMult * chaffBoost * tailwindBoost * webMult;
    const targetVx = moveX * speed + w.crosswindDir * w.crosswindStrength;
    const targetVy = moveY * speed;
    const accel = Math.min(1, dt * 16);
    p.vx += (targetVx - p.vx) * accel;
    p.vy += (targetVy - p.vy) * accel;
  }

  const currentSpd = Math.hypot(p.vx, p.vy);
  if (currentSpd < 45 && p.dashTimer <= 0) {
    p.stillnessRatio = Math.min(1, p.stillnessRatio + dt / 0.8);
  } else {
    p.stillnessRatio = Math.max(0, p.stillnessRatio - dt * 2.5);
  }

  const ab = w.arenaBounds;
  p.x = Math.max(ab.minX + 22, Math.min(ab.maxX - 22, p.x + p.vx * dt));
  p.y = Math.max(ab.minY + 22, Math.min(ab.maxY - 22, p.y + p.vy * dt));

  const targetBank = Math.max(-1, Math.min(1, p.vx / 280));
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 12);

  rt.input.updateAim(w, dt);
  updateDelayedMythicCasts(w, dt, rt.onEnemyDeath);
  updateClockworkWingman(rt, dt);
  updateLivingWeapons(w, dt, rt.onEnemyDeath);
  if (w.alternatorResetTimer > 0) {
    w.alternatorResetTimer = Math.max(0, w.alternatorResetTimer - dt);
    if (w.alternatorResetTimer === 0) w.alternatorBonus = 0;
  }

  if (w.bossIntroHoldTimer > 0) return;
  const plan = w.castPlan;
  if (!plan || plan.blocks.length === 0) return;

  const gunRate = getGunRate(w);
  if (gunRate <= 0) return;

  if (w.enemies.length === 0) {
    p.fireTimer = Math.min(p.fireTimer, 0.08);
    p.alongsideTimer = Math.min(p.alongsideTimer, 0.08);
    return;
  }

  const overchargeRateMult =
    w.overchargeCellTimer > 0 ? OVERCHARGE_CELL_FIRE_RATE_MULT : 1.0;
  fireAlongside(rt, plan, dt * overchargeRateMult * gunRate);
  p.fireTimer -= dt * overchargeRateMult * gunRate;
  if (p.fireTimer > 0) return;

  w.volleyCount += 1;

  // Palindrome Feed relic: every 4th cast fires reversed right-to-left barrel blocks
  const useReversed =
    w.ownedRelicIds.has('palindrome_feed') &&
    w.volleyCount % 4 === 0 &&
    plan.reversedBlocks.length > 0;

  const activeBlocks = useReversed ? plan.reversedBlocks : plan.blocks;
  let blockIdx = p.castBlockCursor % activeBlocks.length;
  // At least one block always takes turns.
  while (activeBlocks[blockIdx].alongside) blockIdx = (blockIdx + 1) % activeBlocks.length;
  const block = activeBlocks[blockIdx];
  p.castBlockCursor = (blockIdx + 1) % activeBlocks.length;
  p.fireTimer = block.fireIntervalSec;
  p.recoilTimer = 0.07;

  const muzzleX = p.x + Math.cos(p.aimAngle) * 20;
  const muzzleY = p.y + Math.sin(p.aimAngle) * 20;

  const isFirstVolley = !w.firstVolleyFired;
  w.firstVolleyFired = true;
  w.bossRelics.lastVolley = block.rootNodes;
  const firstStrikeDoubled =
    isFirstVolley && w.ownedRelicIds.has('first_strike_primer');
  const isMetronomeVolley =
    w.ownedRelicIds.has('brass_metronome') && w.volleyCount % 5 === 0;
  const isCapacitorVolley = plan.hasCapacitorBreech && w.volleyCount % 3 === 0;
  const deadeyeHoverActive =
    w.ownedRelicIds.has('deadeye_hover') && p.stillnessRatio >= 0.95;
  const gyroTight =
    w.ownedRelicIds.has('gyro_stabilizer') && currentSpd > 60 ? 0.85 : 1.0;

  let dmgScale = isMetronomeVolley ? 1.45 : 1.0;
  if (block.alternatorStepBonus && block.alternatorMaxBonus) {
    w.alternatorBonus = Math.min(
      block.alternatorMaxBonus,
      w.alternatorBonus + block.alternatorStepBonus
    );
    w.alternatorResetTimer = 1.5;
    dmgScale *= 1 + w.alternatorBonus;
  }
  if (isMetronomeVolley) {
    spawnBlastRing(w, muzzleX, muzzleY, 52, '#FBBF24', true);
  }
  if (useReversed) {
    spawnFloatingText(w, p.x, p.y - 28, 'PALINDROME!', '#C084FC', 0.8);
  }

  const emitWithRelicAugments = (
    node: CastNode,
    scale: number,
    extraCountMult = 1
  ) => {
    const critBonus = (deadeyeHoverActive ? 0.25 : 0) + (isCapacitorVolley ? 0.35 : 0);
    const augmented: CastNode =
      critBonus > 0 || gyroTight !== 1 || extraCountMult !== 1
        ? {
            ...node,
            critChance: Math.min(0.98, node.critChance + critBonus),
            spreadDeg: node.spreadDeg * gyroTight,
            count: node.count * extraCountMult,
          }
        : node;

    // Burst repeats belong to this volley, so its hits on one foe are counted together.
    const rootShotId = w.nextRootShotId;
    emitCastNode(w, augmented, muzzleX, muzzleY, p.aimAngle, 1.0, -1, rt.onEnemyDeath, {
      damageScale: scale,
    });

    queueBurstRepeats(w, augmented, scale, rootShotId);
  };

  for (let i = 0; i < block.rootNodes.length; i += 1) {
    emitWithRelicAugments(block.rootNodes[i], dmgScale, firstStrikeDoubled ? 2 : 1);
  }

  if (plan.wingNodes.length > 0 && w.volleyCount % WING_GUNS_EVERY === 0) {
    for (const node of plan.wingNodes) emitWithRelicAugments(node, dmgScale);
  }

  if (plan.hasTailGun) {
    const tailX = p.x - Math.cos(p.aimAngle) * 20;
    const tailY = p.y - Math.sin(p.aimAngle) * 20;
    for (const node of block.rootNodes) {
      emitCastNode(w, node, tailX, tailY, p.aimAngle + Math.PI, 1.0, -1, rt.onEnemyDeath, {
        damageScale: TAIL_GUN_POWER * dmgScale,
        suppressTriggers: true,
      });
    }
  }

  // Echo Breech Boss Retrofit: every 3rd volley echoes Slot 1 at 65% power
  if (
    plan.hasEchoBreech &&
    w.volleyCount % 3 === 0 &&
    plan.blocks[0]?.rootNodes[0]
  ) {
    w.delayedMythicCasts.push({
      delay: 0.11,
      node: plan.blocks[0].rootNodes[0],
      spreadScale: 1.0,
      damageScale: 0.65 * dmgScale,
      suppressTriggers: false,
      isGhost: false,
      singleShotOnly: false,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: false,
    });
  }
}
