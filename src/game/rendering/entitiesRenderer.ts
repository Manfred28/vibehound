import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  getPlayerWingEndpoints,
  hasActiveBountyMutator,
  MAX_DYING_UNITS,
  PLAYER_HITBOX_RADIUS,
  PLAYER_WING_RADIUS,
  type EngineWorldState,
} from '../engineState';
import type { SpriteAtlas } from '../sprites';
import { RARITY_META } from '../types';
import { bankFrameIndex, bankFromMotion } from '../bankFrames';
import { ACE_SPECIAL_TELEGRAPH_SEC, getAceMinibossProfile } from '../engine/aceMiniboss';
import { drawLivingWeapons } from '../ordnance/livingWeapons';
import { drawClockworkWingman } from '../ordnance/wingman';
import {
  computeBarrelRollKinematics,
  computeDyingUnitPhase,
  drawMuzzleFlash,
  drawSpinningPropBlur,
} from '../unitAnimations';
import { drawPainterlyFlameStamp, drawSoftBurnSmoke } from './fireZoneRenderer';

/** Single reusable offscreen scratch buffer for silhouette-clipped burning-model overlays (zero per-frame allocations). */
const BURN_SCRATCH_SIZE = 448;
let burnScratchCanvas: HTMLCanvasElement | null = null;
let burnScratchCtx: CanvasRenderingContext2D | null = null;

function getBurnScratch(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!burnScratchCanvas) {
    burnScratchCanvas = document.createElement('canvas');
    burnScratchCanvas.width = BURN_SCRATCH_SIZE;
    burnScratchCanvas.height = BURN_SCRATCH_SIZE;
    burnScratchCtx = burnScratchCanvas.getContext('2d');
  }
  if (!burnScratchCtx) return null;
  return { canvas: burnScratchCanvas, ctx: burnScratchCtx };
}

export function renderLootDrops(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const tNow = world.totalTime;
  for (const drop of world.lootDrops) {
    const rem = drop.maxAge - drop.age;
    // Clear gentle expiry blink in final 2.4s so players notice fading pickups
    const expiryAlpha =
      rem < 2.4 ? 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(tNow * 18 + drop.id)) : 1;
    const bobY = Math.sin(tNow * 4.6 + drop.id * 1.4) * 3.0;
    const pulse = 1 + Math.sin(tNow * 6.5 + drop.id) * 0.06;

    ctx.save();
    ctx.globalAlpha = expiryAlpha;
    ctx.translate(drop.x, drop.y + bobY);

    if (drop.kind === 'scrip_coin') {
      // Soft amber aura + subtle dark grounding shadow
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      glow.addColorStop(0, 'rgba(245, 176, 65, 0.55)');
      glow.addColorStop(0.58, 'rgba(212, 160, 72, 0.2)');
      glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      // Gentle 3D coin tilt shimmer
      const spinX = 0.72 + 0.28 * Math.cos(tNow * 3.4 + drop.id * 1.7);
      ctx.save();
      ctx.scale(spinX * pulse, pulse);

      // Dark ink silhouette backing + metallic brass rim gradient
      const rimGrad = ctx.createLinearGradient(-10, -10, 10, 10);
      rimGrad.addColorStop(0, '#FEF08A');
      rimGrad.addColorStop(0.45, '#D97706');
      rimGrad.addColorStop(1, '#78350F');
      ctx.fillStyle = rimGrad;
      ctx.strokeStyle = '#1C1208';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * 10.2;
        const ry = Math.sin(a) * 10.2;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Recessed inner milled medallion disc
      const faceGrad = ctx.createRadialGradient(-2.2, -2.5, 1, 0, 0, 7.2);
      faceGrad.addColorStop(0, '#FEF9C3');
      faceGrad.addColorStop(0.55, '#F5B041');
      faceGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = faceGrad;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Embossed Winghound wing-and-bar stamp
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-1.3, -3.8, 2.6, 7.6);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(-0.8, -3.4, 1.3, 6.8);
      ctx.restore();

      // Crisp 4-point brass glint star twinkling on upper-left rim
      const star = 0.55 + 0.45 * Math.sin(tNow * 8.5 + drop.id * 2.1);
      ctx.fillStyle = `rgba(255, 251, 235, ${star.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-6, -8.8);
      ctx.lineTo(-5.2, -6.4);
      ctx.lineTo(-2.8, -5.6);
      ctx.lineTo(-5.2, -4.8);
      ctx.lineTo(-6, -2.4);
      ctx.lineTo(-6.8, -4.8);
      ctx.lineTo(-9.2, -5.6);
      ctx.lineTo(-6.8, -6.4);
      ctx.closePath();
      ctx.fill();
    } else if (drop.kind === 'repair_rivet') {
      // Restorative emerald halo + gentle expanding pulse ring
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.58)');
      glow.addColorStop(0.55, 'rgba(16, 185, 129, 0.22)');
      glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      const ringCyc = (tNow * 1.15 + drop.id * 0.37) % 1;
      ctx.strokeStyle = `rgba(110, 231, 183, ${((1 - ringCyc) * 0.52).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + ringCyc * 9, 0, Math.PI * 2);
      ctx.stroke();

      // Machined brass octagonal bezel with dark ink outline
      const rBezel = 12.2 * pulse;
      const bezelGrad = ctx.createLinearGradient(-11, -11, 11, 11);
      bezelGrad.addColorStop(0, '#FDE68A');
      bezelGrad.addColorStop(0.5, '#C28A2B');
      bezelGrad.addColorStop(1, '#5C3A0E');
      ctx.fillStyle = bezelGrad;
      ctx.strokeStyle = '#0F1A17';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * rBezel;
        const ry = Math.sin(a) * rBezel;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glossy emerald-enamel domed core
      const domeGrad = ctx.createRadialGradient(-2.6, -3.0, 1.2, 0, 0, 9.6 * pulse);
      domeGrad.addColorStop(0, '#34D399');
      domeGrad.addColorStop(0.62, '#047857');
      domeGrad.addColorStop(1, '#064E3B');
      ctx.fillStyle = domeGrad;
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shadowed crisp ivory repair cross + gloss reflection
      ctx.fillStyle = 'rgba(6, 46, 36, 0.55)';
      ctx.fillRect(-5.2, -1.3, 11, 3.8);
      ctx.fillRect(-1.3, -5.2, 3.8, 11);
      ctx.fillStyle = '#ECFDF5';
      ctx.fillRect(-5.6, -2.0, 11.2, 4.0);
      ctx.fillRect(-2.0, -5.6, 4.0, 11.2);
    } else if (drop.kind === 'overcharge_cell') {
      // Electric cobalt-cyan Leyden aura
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 27);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.62)');
      glow.addColorStop(0.55, 'rgba(14, 165, 233, 0.24)');
      glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(pulse, pulse);

      // Riveted glass & brass Leyden Overcharge Battery casing
      const glassGrad = ctx.createLinearGradient(-7.5, 0, 7.5, 0);
      glassGrad.addColorStop(0, '#082F49');
      glassGrad.addColorStop(0.38, '#0284C7');
      glassGrad.addColorStop(0.68, '#38BDF8');
      glassGrad.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = '#0B111E';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-7.5, -10, 15, 20, 3.5);
      ctx.fill();
      ctx.stroke();

      // Glowing surging plasma core + specular glass streak
      const surge = 0.72 + 0.28 * Math.sin(tNow * 12 + drop.id);
      ctx.fillStyle = `rgba(186, 230, 253, ${surge.toFixed(2)})`;
      ctx.fillRect(-4.2, -5.8, 8.4, 11.6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(-4.6, -6.5, 2.0, 13.0);

      // Machined brass top & bottom terminal caps
      const capGrad = ctx.createLinearGradient(-8, 0, 8, 0);
      capGrad.addColorStop(0, '#92400E');
      capGrad.addColorStop(0.45, '#FDE68A');
      capGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = capGrad;
      ctx.strokeStyle = '#1C1208';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-8.2, -12.5, 16.4, 4.2, 1.5);
      ctx.roundRect(-8.2, 8.3, 16.4, 4.2, 1.5);
      ctx.fill();
      ctx.stroke();

      // Top brass cathode nub
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-3.2, -14.8, 6.4, 2.5);
      ctx.restore();

      // Crackling micro-arc zigzags around the cell
      const arcAng = tNow * 3.8 + drop.id * 1.9;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      for (let a = 0; a < 2; a += 1) {
        const ang = arcAng + a * Math.PI;
        const ax0 = Math.cos(ang) * 11;
        const ay0 = Math.sin(ang) * 11;
        const ax1 = Math.cos(ang + 0.42) * 15;
        const ay1 = Math.sin(ang + 0.42) * 15;
        const ax2 = Math.cos(ang + 0.78) * 11.5;
        const ay2 = Math.sin(ang + 0.78) * 11.5;
        ctx.beginPath();
        ctx.moveTo(ax0, ay0);
        ctx.lineTo(ax1, ay1);
        ctx.lineTo(ax2, ay2);
        ctx.stroke();
      }
    } else {
      const meta = RARITY_META[drop.rarity] ?? RARITY_META.common;
      const spriteKey =
        drop.kind === 'weapon'
          ? 'loot_weapon'
          : drop.kind === 'module'
            ? 'loot_module'
            : drop.kind === 'cube'
              ? 'loot_cube'
              : drop.kind === 'relic'
                ? 'loot_relic'
                : drop.kind === 'seal' || drop.kind === 'signet'
                  ? 'loot_warrant_scroll'
                  : 'loot_craft_orb';
      const sprite = atlas.units[spriteKey];

      // Rarity beacon halo behind painted crate/chest/orb
      const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
      halo.addColorStop(0, `${meta.color}70`);
      halo.addColorStop(0.6, `${meta.color}24`);
      halo.addColorStop(1, `${meta.color}00`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      if (sprite?.ready) {
        const size = 34 * pulse;
        ctx.drawImage(sprite.canvas, -size * 0.5, -size * 0.5, size, size);
      } else {
        ctx.fillStyle = '#18202E';
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

export function renderPlayer(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const p = world.player;

  // Blink softly during post-hit invulnerability
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  } else {
    ctx.save();
  }

  ctx.translate(p.x, p.y);

  // Readability aid: soft ink under-glow + faint warm rim so Barnaby separates from any backdrop
  // (painted towers, biplanes, void art) without adding a hard modern outline.
  const underGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, 46);
  underGlow.addColorStop(0, 'rgba(6, 9, 16, 0.42)');
  underGlow.addColorStop(0.7, 'rgba(6, 9, 16, 0.18)');
  underGlow.addColorStop(1, 'rgba(6, 9, 16, 0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  const hullFrac = p.maxHp > 0 ? p.hp / p.maxHp : 1;
  const isLowHull = p.hp > 0 && hullFrac <= 0.35;
  if (isLowHull) {
    const isCritical = hullFrac <= 0.2;
    const pulse = 0.55 + 0.45 * Math.sin(world.totalTime * (isCritical ? 11 : 6.5));
    const ringAlpha = isCritical ? 0.55 + pulse * 0.38 : 0.38 + pulse * 0.32;
    ctx.strokeStyle = `rgba(244, 63, 94, ${ringAlpha.toFixed(2)})`;
    ctx.lineWidth = isCritical ? 2.2 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle remaining-hull crimson arc cue on outer edge
    ctx.strokeStyle = `rgba(253, 164, 175, ${(ringAlpha * 0.72).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 43.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, hullFrac));
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  const roll = computeBarrelRollKinematics(
    p.dashTimer,
    p.dashDuration,
    p.dashRecoveryTimer,
    p.dashRollSign
  );

  // Barrel-roll brass-gold slipstream halo (anticipation build -> execution aura -> recovery fade)
  if (roll.phase !== 'none' && roll.rollGlow > 0.02) {
    const auraR = 36 + roll.rollGlow * 10;
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, auraR);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0)');
    aura.addColorStop(0.68, `rgba(253, 224, 71, ${(roll.rollGlow * 0.24).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(245, 176, 65, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    if (roll.phase === 'execution') {
      ctx.strokeStyle = `rgba(254, 249, 195, ${(roll.rollGlow * 0.65).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 32 + roll.rollGlow * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const hitJolt = p.hitFlash > 0 ? Math.min(1, p.hitFlash / 0.14) : 0;
  const hitJitterX =
    hitJolt > 0 ? Math.sin(world.totalTime * 82) * hitJolt * 2.2 : 0;

  const planeSpriteById = {
    terrier: atlas.units.player_barnaby,
    broadhead: atlas.units.player_broadhead,
    swift: atlas.units.player_swift,
    moth: atlas.units.player_moth,
    dachshund: atlas.units.player_dachshund,
  } as const;
  const scarfColorByPlane = {
    terrier: '#FAF2E2',
    broadhead: '#F43F5E',
    swift: '#38BDF8',
    moth: '#34D399',
    dachshund: '#A78BFA',
  } as const;
  const chosenSprite = planeSpriteById[world.activePlaneId] ?? atlas.units.player_barnaby;
  const barnabySprite = chosenSprite.ready ? chosenSprite : atlas.units.player_barnaby;
  if (barnabySprite.ready) {
    // Player biplane sprites are illustrated facing UP (12 o'clock) -> align to p.aimAngle
    const recFrac = p.recoilTimer > 0 ? Math.min(1, p.recoilTimer / 0.11) : 0;
    const recPunch = recFrac * recFrac;
    const speed = Math.hypot(p.vx, p.vy);

    // Near-miss wing flutter: a quick dip toward the skimmed wing (cosmetic)
    const skimFlutter =
      p.skimFlutterTimer > 0
        ? p.skimFlutterSide * 0.11 * Math.sin((1 - p.skimFlutterTimer / 0.12) * Math.PI)
        : 0;
    ctx.rotate(p.aimAngle + Math.PI / 2 + p.bank * 0.025 + skimFlutter + roll.extraRot);
    ctx.translate(hitJitterX, recPunch * 3.2 + roll.offsetY);

    // Draw corkscrew slipstream arcs in un-flipped local fuselage space during barrel-roll
    const drawW = world.activePlaneId === 'broadhead' ? 74 : 70;
    const drawH = drawW * (barnabySprite.height / barnabySprite.width);
    const oy = -drawH * barnabySprite.pivotY;

    if (roll.phase === 'execution') {
      const helixPhase = roll.execProgress * Math.PI * 2 * p.dashRollSign;
      const helixAlpha = 0.28 + roll.rollGlow * 0.48;
      ctx.save();
      ctx.lineCap = 'round';
      for (let side = -1; side <= 1; side += 2) {
        const wingX = side * drawW * 0.42;
        ctx.strokeStyle = `rgba(254, 249, 195, ${helixAlpha.toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let s = 0; s <= 10; s += 1) {
          const t = s / 10;
          const a = helixPhase - t * Math.PI * 1.45 * p.dashRollSign;
          const hx = Math.cos(a) * wingX;
          const hy = oy + drawH * 0.42 + t * 44;
          if (s === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (roll.phase === 'anticipation') {
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.3 + roll.rollGlow * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      const tuckSpan = drawW * 0.46;
      ctx.beginPath();
      ctx.moveTo(-tuckSpan, oy + drawH * 0.36);
      ctx.lineTo(-tuckSpan + 6, oy + drawH * 0.52);
      ctx.moveTo(tuckSpan, oy + drawH * 0.36);
      ctx.lineTo(tuckSpan - 6, oy + drawH * 0.52);
      ctx.stroke();
      ctx.restore();
    } else if (roll.phase === 'recovery') {
      const wispAlpha = (1 - roll.recoveryProgress) * 0.42;
      const wispLen = 14 + (1 - roll.recoveryProgress) * 14;
      ctx.save();
      ctx.strokeStyle = `rgba(254, 243, 199, ${wispAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(-drawW * 0.48, oy + drawH * 0.46 + wispLen);
      ctx.moveTo(drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(drawW * 0.48, oy + drawH * 0.46 + wispLen);
      ctx.stroke();
      ctx.restore();
    }

    const bankSquash = roll.phase === 'execution' ? 1 : 1 - Math.abs(p.bank) * 0.11;
    const sx =
      bankSquash *
      (1 + recPunch * 0.05 + hitJolt * 0.05) *
      roll.scaleX *
      roll.liftScale;
    const sy =
      (1 - recPunch * 0.055 - hitJolt * 0.045) * roll.scaleY * roll.liftScale;
    ctx.scale(sx, sy);

    // Subtle dual wingtip slipstream ribbons when banking/cruising briskly
    if (speed > 135) {
      const slipAlpha = Math.min(0.4, (speed - 135) / 520);
      const slipLen = 14 + Math.min(20, (speed - 135) * 0.08);
      ctx.strokeStyle = `rgba(244, 239, 230, ${slipAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(-drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.moveTo(drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.stroke();
    }

    // Live animated billowing silk scarf in each pilot's signature colour (including Barnaby's cream silk)
    const scarfLen = 23 + Math.min(15, speed * 0.042);
    const wave1 = Math.sin(p.scarfPhase) * 6.8 - p.bank * 6.2;
    const wave2 = Math.cos(p.scarfPhase * 1.18) * 9.8 - p.bank * 9.2;
    const scarfStartY = oy + drawH * 0.56;
    const scarfColor = scarfColorByPlane[world.activePlaneId] ?? '#FAF2E2';
    ctx.lineCap = 'round';
    // Secondary trailing silk tail (shorter, offset flutter)
    const tailWave = Math.sin(p.scarfPhase * 1.32 + 1.1) * 7.2 - p.bank * 7;
    ctx.strokeStyle = '#1A1412';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(1.5, scarfStartY + 1);
    ctx.quadraticCurveTo(
      1.5 + wave1 * 0.42,
      scarfStartY + scarfLen * 0.42,
      1.5 + tailWave,
      scarfStartY + scarfLen * 0.78
    );
    ctx.stroke();
    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(1.5, scarfStartY + 1);
    ctx.quadraticCurveTo(
      1.5 + wave1 * 0.42,
      scarfStartY + scarfLen * 0.42,
      1.5 + tailWave,
      scarfStartY + scarfLen * 0.78
    );
    ctx.stroke();

    // Primary silk streamer with ink contour + soft silk highlight
    ctx.strokeStyle = '#1A1412';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();
    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(2.6, scarfStartY + 1);
    ctx.quadraticCurveTo(
      2.6 + wave1 * 0.6,
      scarfStartY + scarfLen * 0.48,
      2.6 + wave2 * 0.88,
      scarfStartY + scarfLen * 0.86
    );
    ctx.stroke();

    // Per-airframe spinning brass propeller blur aligned to each plane's nose cone
    const planeId = world.activePlaneId;
    if (planeId === 'broadhead') {
      drawSpinningPropBlur(ctx, 0, oy + 4, 14, world.totalTime, 0, 52);
    } else if (planeId === 'swift') {
      drawSpinningPropBlur(ctx, 0, oy + 6, 11.5, world.totalTime, 0, 68);
    } else if (planeId === 'moth') {
      drawSpinningPropBlur(ctx, 0, oy + 5, 12.5, world.totalTime, 0, 60);
    } else {
      drawSpinningPropBlur(ctx, 0, oy + 5, 13, world.totalTime, 0, 56);
    }

    // Alchemist Moth: twin trailing emerald-gold alchemical vapor ribbons behind wing vents
    if (planeId === 'moth') {
      ctx.save();
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const vx = side * drawW * 0.24;
        const vy = oy + drawH * 0.68;
        const flutter = Math.sin(world.totalTime * 11 + side * 1.4) * 3.2;
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.36)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.quadraticCurveTo(vx + flutter * 0.6, vy + 9, vx + flutter, vy + 18);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(vx, vy + 1);
        ctx.quadraticCurveTo(vx + flutter * 0.5, vy + 7, vx + flutter * 0.85, vy + 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Lean into the turn as seen from the cockpit, whichever way the nose points
    const frames = barnabySprite.frames;
    const rollBankBias =
      roll.phase === 'execution'
        ? Math.sin(roll.execProgress * Math.PI * 2) * p.dashRollSign
        : bankFromMotion(p.vx, p.vy, p.aimAngle);
    const activeFrame = frames
      ? frames[bankFrameIndex(rollBankBias, frames.length)]
      : null;
    const pxScale = drawH / Math.max(1, barnabySprite.height);
    const fW = activeFrame ? Math.min(drawW * 1.28, activeFrame.width * pxScale) : drawW;
    const fH = activeFrame ? activeFrame.height * pxScale : drawH;
    const fOx = -fW * barnabySprite.pivotX;
    const fOy = -fH * barnabySprite.pivotY;

    ctx.drawImage(
      activeFrame ? activeFrame.canvas : barnabySprite.canvas,
      fOx,
      fOy,
      fW,
      fH
    );
    if (roll.bellyShade > 0.02) {
      // Subtle inverted-belly bronze glint during the upside-down apex of the 360° roll
      ctx.save();
      ctx.globalAlpha = roll.bellyShade * 0.55;
      ctx.drawImage(
        activeFrame ? activeFrame.hitFlash : barnabySprite.hitFlash,
        fOx,
        fOy,
        fW,
        fH
      );
      ctx.restore();
    }
    if (p.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.hitFlash / 0.14) * 0.38;
      ctx.drawImage(
        activeFrame ? activeFrame.hitFlash : barnabySprite.hitFlash,
        fOx,
        fOy,
        fW,
        fH
      );
      ctx.restore();
    }

    // Tesla Swift: subtle live wingtip coil crackle arcs
    if (planeId === 'swift') {
      const sparkPulse = Math.sin(world.totalTime * 22);
      if (sparkPulse > -0.2 || recFrac > 0.25) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          const tipX = side * fW * 0.45;
          const tipY = fOy + fH * 0.44;
          const jitter = Math.sin(world.totalTime * 47 + side * 2.3) * 3.5;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX + side * 3.5, tipY + 4 + jitter * 0.5);
          ctx.lineTo(tipX + side * 1.2, tipY + 9 + jitter);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Crisp muzzle flash aligned to each airframe's gun layout
    if (recFrac > 0.3) {
      if (planeId === 'broadhead') {
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * fW * 0.34, fOy + fH * 0.22);
          ctx.scale(1, -1);
          drawMuzzleFlash(ctx, 0, 0, recFrac, '#F5B041', 8.5);
          ctx.restore();
        }
      } else {
        const flashHex =
          planeId === 'swift' ? '#7DD3FC' : planeId === 'moth' ? '#6EE7B7' : planeId === 'dachshund' ? '#C4B5FD' : '#F5B041';
        ctx.save();
        ctx.translate(0, oy + 2);
        ctx.scale(1, -1);
        drawMuzzleFlash(ctx, 0, 0, recFrac, flashHex, 10);
        ctx.restore();
      }
    }
  } else {
    // Instant procedural fallback during initial image decode (nose faces +X)
    ctx.rotate(p.aimAngle + roll.extraRot);
    ctx.translate(-roll.offsetY, hitJitterX);
    ctx.scale(roll.scaleY * roll.liftScale, roll.scaleX * roll.liftScale);

    ctx.strokeStyle = '#F4EFE6';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(
      -15,
      Math.sin(p.scarfPhase) * 6,
      -26,
      Math.cos(p.scarfPhase * 1.2) * 8
    );
    ctx.stroke();

    const wingSpan = 24 * (1 - Math.abs(p.bank) * 0.16);

    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.moveTo(-14, -9);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-22, 10);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#B91C1C';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-5, -wingSpan, 13, wingSpan * 2, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4EFE6';
    ctx.beginPath();
    ctx.arc(1.5, -wingSpan + 6.5, 3.2, 0, Math.PI * 2);
    ctx.arc(1.5, wingSpan - 6.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#C68B36';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -6.5, -18, -4.5);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-18, 4.5);
    ctx.quadraticCurveTo(14, 6.5, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B2820';
    ctx.beginPath();
    ctx.arc(-2, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.ellipse(-3, -5.2, 3.2, 1.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-3, 5.2, 3.2, 1.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(1.2, -2, 1.5, 0, Math.PI * 2);
    ctx.arc(1.2, 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 239, 230, 0.65)';
    ctx.lineWidth = 2.2;
    const propLen = 10 + Math.sin(p.propAngle) * 2;
    ctx.beginPath();
    ctx.moveTo(22, -propLen);
    ctx.lineTo(22, propLen);
    ctx.stroke();
  }

  ctx.restore();

  if (world.castPlan?.wingmanNode) {
    drawClockworkWingman(ctx, world.wingmanX, world.wingmanY, world.wingmanAngle, world.totalTime);
  }
  drawLivingWeapons(ctx, world, atlas);

  // Active Energy Shield cobalt Fresnel dome & specular shimmer arcs around player airframe
  if (p.maxShield > 0 && p.shield > 0) {
    const esFrac = Math.max(0.15, p.shield / p.maxShield);
    const recharging = p.shield < p.maxShield && p.esDelayTimer <= 0;
    const pulseAlpha =
      p.shieldFlash > 0
        ? 0.78
        : recharging
          ? 0.28 + Math.sin(world.totalTime * 9) * 0.1
          : 0.18 + esFrac * 0.18;
    const shieldR = 32.5;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Fresnel inner perimeter wash (clear center so airframe stays razor sharp)
    const domeGrad = ctx.createRadialGradient(0, 0, shieldR * 0.58, 0, 0, shieldR);
    domeGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    domeGrad.addColorStop(0.76, `rgba(14, 165, 233, ${(pulseAlpha * 0.22).toFixed(3)})`);
    domeGrad.addColorStop(1, `rgba(125, 211, 252, ${(pulseAlpha * 0.62).toFixed(3)})`);
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
    ctx.fill();

    // Primary beveled cobalt boundary ring
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulseAlpha.toFixed(2)})`;
    ctx.lineWidth = p.shieldFlash > 0 ? 2.8 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
    ctx.stroke();

    // 3 orbiting specular glass-like shield highlight arcs
    const arcSpin = world.totalTime * (recharging ? 2.1 : 0.95);
    ctx.strokeStyle = `rgba(224, 242, 254, ${Math.min(0.95, pulseAlpha * 1.45).toFixed(2)})`;
    ctx.lineWidth = p.shieldFlash > 0 ? 1.8 : 1.25;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k += 1) {
      const a0 = arcSpin + k * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, shieldR - 1.1, a0, a0 + 0.58);
      ctx.stroke();
    }

    // Subtle ionized recharge crackle motes while shield is actively regenerating
    if (recharging) {
      for (let m = 0; m < 4; m += 1) {
        const a = -world.totalTime * 2.6 + m * (Math.PI * 0.5);
        const mx = Math.cos(a) * (shieldR + 1.5);
        const my = Math.sin(a) * (shieldR + 1.5);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
        ctx.beginPath();
        ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cathedral Refractor active shimmer (>60% ES: +Ordnance Damage & Armor Shred)
    if (world.defenseProfile.hasCathedralRefractor && p.shield / p.maxShield >= 0.6) {
      const refSpin = world.totalTime * 1.15;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k += 1) {
        const a0 = refSpin + k * (Math.PI * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, 36.5, a0, a0 + 0.92);
        ctx.stroke();
        const nx = Math.cos(a0 + 0.46) * 36.5;
        const ny = Math.sin(a0 + 0.46) * 36.5;
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(nx, ny, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Solar Astrolabe Radiant Ward meridian halo while Energy Shield holds
  if (world.defenseProfile.hasSolarAstrolabe && p.shield > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-world.totalTime * 1.1);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp twin-arc emerald-gold slipstream burst when Evading an incoming shot
  if (p.evadeRingTimer > 0) {
    const prog = 1 - p.evadeRingTimer / 0.42;
    const ease = 1 - Math.pow(1 - prog, 2);
    const alpha = Math.max(0, 1 - prog);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.aimAngle + Math.PI / 2);
    ctx.lineCap = 'round';

    // Outer emerald slipstream shock ring
    ctx.strokeStyle = `rgba(52, 211, 153, ${(alpha * 0.85).toFixed(2)})`;
    ctx.lineWidth = 2.6 * (1 - prog * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, 21 + ease * 30, 0, Math.PI * 2);
    ctx.stroke();

    // Twin ivory-gold wingtip breeze arcs
    ctx.strokeStyle = `rgba(254, 249, 195, ${(alpha * 0.92).toFixed(2)})`;
    ctx.lineWidth = 1.8 * (1 - prog * 0.35);
    const innerR = 16 + ease * 24;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, innerR, Math.PI * 0.28, Math.PI * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  // Sticky gossamer silk-web snare feedback around airframe while slowed inside an Act 2 web patch
  if (p.webSlowed) {
    const webSpin = world.totalTime * 0.45;
    const webR = 28;
    const spokes = 8;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Delicate radial silk spokes + scalloped catenary rings
    ctx.strokeStyle = 'rgba(233, 213, 255, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let s = 0; s < spokes; s += 1) {
      const a = webSpin + (s / spokes) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * webR, Math.sin(a) * webR);
    }
    ctx.stroke();

    for (let ringIdx = 0; ringIdx < 2; ringIdx += 1) {
      const rr = ringIdx === 0 ? 17.5 : webR - 1.5;
      ctx.strokeStyle = ringIdx === 0 ? 'rgba(216, 180, 254, 0.62)' : 'rgba(243, 232, 255, 0.82)';
      ctx.lineWidth = ringIdx === 0 ? 1.0 : 1.35;
      ctx.beginPath();
      for (let s = 0; s < spokes; s += 1) {
        const a0 = webSpin + (s / spokes) * Math.PI * 2;
        const a1 = webSpin + ((s + 1) / spokes) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        if (s === 0) ctx.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
        ctx.quadraticCurveTo(
          Math.cos(aMid) * (rr * 0.84),
          Math.sin(aMid) * (rr * 0.84),
          Math.cos(a1) * rr,
          Math.sin(a1) * rr
        );
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Glistening sticky silk dew-beads at alternating outer spoke nodes
    ctx.fillStyle = 'rgba(250, 245, 255, 0.92)';
    for (let s = 0; s < spokes; s += 2) {
      const a = webSpin + (s / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (webR - 1.5), Math.sin(a) * (webR - 1.5), 1.75, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 10, 24, 0.85)';
    ctx.fillText('WEBBED', 0.8, 40.8);
    ctx.fillStyle = '#F3E8FF';
    ctx.fillText('WEBBED', 0, 40);
    ctx.restore();
  }

  // Optional "Show hitbox core" visual aid (Settings → Visuals). Off by default.
  if (world.showHitboxCore) {
    const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = PLAYER_WING_RADIUS * 2;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_HITBOX_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

export function renderEnemies(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas,
  usedTouchInput: boolean
): void {
  for (const e of world.enemies) {
    const handler = ENEMY_ARCHETYPES[e.kind];

    // Subtle brass target-lock ring when predictive auto-aim is actively tracking
    if (usedTouchInput && e.id === world.autoAimTargetId) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Specialized Sunken Apex abyssal teal-gold crown ring
    if (e.sunkenApex) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const aura = ctx.createRadialGradient(0, 0, e.radius * 0.35, 0, 0, e.radius + 38);
      aura.addColorStop(0, 'rgba(45, 212, 191, 0.30)');
      aura.addColorStop(0.65, 'rgba(20, 184, 166, 0.14)');
      aura.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(world.totalTime * 0.65);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([14, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.isStalker) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (e.isConvoyPod) {
      const barge = world.enemies.find((u) => u.isConvoyBarge && u.hp > 0);
      if (barge) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(barge.x, barge.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (e.isBountyRival) {
      // Live dotted golden theft-tether to the Escrow crate the Rival is diving to snatch
      if (e.rivalChasingLootId !== undefined) {
        const lootTarget = world.lootDrops.find((d) => d.id === e.rivalChasingLootId);
        if (lootTarget) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -world.totalTime * 54;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(lootTarget.x, lootTarget.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(
            lootTarget.x,
            lootTarget.y,
            16 + Math.sin(world.totalTime * 12) * 3,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }
      }

      // Unmistakable counter-rotating crimson & gilded mercenary target reticle
      const rivalPulse = 0.5 + 0.5 * Math.sin(world.totalTime * 9.5);
      ctx.save();
      ctx.translate(e.x, e.y);
      const auraGrad = ctx.createRadialGradient(0, 0, e.radius * 0.4, 0, 0, e.radius + 26);
      auraGrad.addColorStop(0, `rgba(251, 191, 36, ${(0.24 + rivalPulse * 0.14).toFixed(2)})`);
      auraGrad.addColorStop(0.65, 'rgba(244, 63, 94, 0.14)');
      auraGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(world.totalTime * 2.1);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 15, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-world.totalTime * 3.8);
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 22 + rivalPulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 crisp golden crosshair brackets
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.0;
      const tickIn = e.radius + 12;
      const tickOut = e.radius + 25;
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * tickIn, Math.sin(a) * tickIn);
        ctx.lineTo(Math.cos(a) * tickOut, Math.sin(a) * tickOut);
      }
      ctx.stroke();
      ctx.restore();

      // Edge-clamped arrival/flank alert chevron while near or outside arena border
      const ab = world.arenaBounds;
      if (e.x < ab.minX + 36 || e.x > ab.maxX - 36) {
        const isLeft = e.x < (ab.minX + ab.maxX) * 0.5;
        const cx = isLeft ? ab.minX + 26 : ab.maxX - 26;
        const cy = Math.max(ab.minY + 60, Math.min(ab.maxY - 60, e.y));
        const dir = isLeft ? 1 : -1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = rivalPulse > 0.5 ? '#FDE047' : '#F43F5E';
        ctx.strokeStyle = '#0B111E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dir * 14, 0);
        ctx.lineTo(-dir * 8, -10);
        ctx.lineTo(-dir * 4, 0);
        ctx.lineTo(-dir * 8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.isMiniboss && !handler.isBoss) {
      const profile = getAceMinibossProfile(e.kind);
      const isP2 = e.phase >= 2;
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * (isP2 ? 9.5 : 5.5) + e.id);
      ctx.save();
      ctx.translate(e.x, e.y);

      // Soft radial Ace command halo
      const haloR = e.radius + (isP2 ? 26 : 20);
      const haloGrad = ctx.createRadialGradient(0, 0, e.radius * 0.4, 0, 0, haloR);
      haloGrad.addColorStop(0, isP2 ? 'rgba(249, 115, 22, 0.24)' : 'rgba(245, 176, 65, 0.16)');
      haloGrad.addColorStop(1, 'rgba(245, 176, 65, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Outer command ring
      ctx.save();
      ctx.rotate(world.totalTime * (isP2 ? 1.45 : 0.85));
      ctx.strokeStyle = isP2
        ? `rgba(251, 146, 60, ${(0.72 + pulse * 0.25).toFixed(2)})`
        : 'rgba(244, 63, 94, 0.78)';
      ctx.lineWidth = isP2 ? 3.0 : 2.5;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting brass Ace chevron pips (4 in Phase 1, 6 in Phase 2)
      const pipCount = isP2 ? 6 : 4;
      ctx.fillStyle = isP2 ? '#FEF08A' : profile.accentHex;
      for (let pi = 0; pi < pipCount; pi += 1) {
        const pa = (pi / pipCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * (e.radius + 16), Math.sin(pa) * (e.radius + 16), isP2 ? 3.2 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Counter-rotating inner gilded ring
      ctx.save();
      ctx.rotate(-world.totalTime * (isP2 ? 2.1 : 1.35));
      ctx.strokeStyle = isP2 ? 'rgba(254, 240, 138, 0.9)' : 'rgba(245, 176, 65, 0.82)';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Converging Ace Signature Maneuver telegraph (0.78s wind-up)
      if ((e.aceSpecialTelegraph ?? 0) > 0) {
        const frac = Math.max(0, Math.min(1, (e.aceSpecialTelegraph ?? 0) / ACE_SPECIAL_TELEGRAPH_SEC));
        const teleR = e.radius + 12 + frac * 42;
        ctx.strokeStyle = profile.accentHex;
        ctx.lineWidth = 2.6 + (1 - frac) * 1.6;
        ctx.globalAlpha = 0.45 + (1 - frac) * 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, teleR, 0, Math.PI * 2);
        ctx.stroke();

        // Directional aim lock ticks
        const aim = e.aceSpecialAngle ?? e.angle;
        ctx.rotate(aim);
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.moveTo(e.radius + 28, 0);
        ctx.lineTo(e.radius + 18, -6);
        ctx.lineTo(e.radius + 18, 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (e.isElite && !handler.isBoss) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-world.totalTime * 0.9);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Volatile Elites mutator visual signifier: pulsing unstable crimson ring & ember pips on live carriers
    if (
      hasActiveBountyMutator(world, 'volatile_elites') &&
      (e.isElite || e.isMiniboss) &&
      !handler.isBoss &&
      !e.isConvoyPod
    ) {
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 7.2 + e.id);
      const vRadius = e.radius + (e.isMiniboss ? 21 : 16) + pulse * 3;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 1.45);
      ctx.strokeStyle = `rgba(244, 63, 94, ${(0.52 + pulse * 0.36).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.4 : 1.9;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, vRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pulse > 0.65 ? '#FEF08A' : '#FB7185';
      const pipCount = e.isMiniboss ? 6 : 4;
      for (let pIdx = 0; pIdx < pipCount; pIdx += 1) {
        const pa = (pIdx / pipCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * vRadius, Math.sin(pa) * vRadius, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Archetype underlay (sniper sightline telegraph, lunge vector, golden bullion aura, etc.)
    handler.drawUnderlay?.(ctx, e, world.totalTime, world.projectileOutlines);

    // Subtle warm ember cast beneath ignited hulls (kept delicate so the silhouette-clipped flaming overlay leads)
    if (e.igniteTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 10 + e.id);
      const heatGlow = ctx.createRadialGradient(0, 0, e.radius * 0.25, 0, 0, e.radius + 7);
      heatGlow.addColorStop(0, `rgba(234, 88, 12, ${(0.12 + pulse * 0.06).toFixed(3)})`);
      heatGlow.addColorStop(0.7, `rgba(180, 42, 14, ${(0.08 + pulse * 0.04).toFixed(3)})`);
      heatGlow.addColorStop(1, 'rgba(180, 42, 14, 0)');
      ctx.fillStyle = heatGlow;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Metallic steel-silver hull armor rim when Endless Dark Armor Shell is intact
    if (e.armor > 0 && e.maxArmor > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const armorPct = Math.max(0.15, e.armor / e.maxArmor);
      const rimR = e.radius + (handler.isBoss ? 10 : 5.5);
      ctx.strokeStyle = `rgba(203, 213, 225, ${0.42 + armorPct * 0.36})`;
      ctx.lineWidth = handler.isBoss ? 3.0 : 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.stroke();

      // Traveling specular steel glint arc along armored plating
      const glintAng = world.totalTime * 1.4 + e.id * 1.3;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = handler.isBoss ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, glintAng, glintAng + Math.PI * 0.34);
      ctx.stroke();
      ctx.restore();
    } else if (e.armorBrokenTimer > 0) {
      // Cracked amber-white fracture ring during the brief +25% Armor-Broken vulnerability window
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 16 + e.id);
      const crackR = e.radius + (handler.isBoss ? 12 : 7);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 + pulse * 0.3})`;
      ctx.lineWidth = handler.isBoss ? 2.8 : 2.0;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, crackR, -world.totalTime * 2.4, -world.totalTime * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Scorched molten-crack halo beneath targets vulnerable to Fire DoTs (Magma Mortar feedback)
    if (e.scorchedTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.35 + Math.sin(world.totalTime * 11 + e.id) * 0.14;
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse + 0.32})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 10,
        -world.totalTime * 1.8,
        -world.totalTime * 1.8 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Sundered crimson-ivory sigil ring beneath targets vulnerable to all damage (Soul-Shard Lance feedback)
    if (e.sunderTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(253, 164, 175, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 13,
        world.totalTime * 2.1,
        world.totalTime * 2.1 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Stray relic that goes off when its ace falls (Ascension 2): brass-rimmed ember orbs
    if (e.strayRelic === 'burst') {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.72 + 0.28 * Math.sin(world.totalTime * 7);
      const orbitR = e.radius + 13;
      ctx.strokeStyle = `rgba(251, 146, 60, ${(0.24 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, world.totalTime * 1.1, world.totalTime * 1.1 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 5; k += 1) {
        const a = world.totalTime * 1.6 + (k * Math.PI * 2) / 5;
        const ox = Math.cos(a) * orbitR;
        const oyOrb = Math.sin(a) * orbitR;
        ctx.fillStyle = '#1B0F06';
        ctx.beginPath();
        ctx.arc(ox, oyOrb, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(249, 115, 22, ${pulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ox, oyOrb, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(ox - 1, oyOrb - 1, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Boss Phase-Transition Invulnerable Aegis hex ring (Arch-Baroness Nyx)
    if ((e.invulnTimer ?? 0) > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.55 + 0.3 * Math.sin(world.totalTime * 10);
      const shieldR = e.radius + 22;
      ctx.strokeStyle = `rgba(253, 230, 138, ${pulse.toFixed(2)})`;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = world.totalTime * 0.8 + (k * Math.PI) / 3;
        const hx = Math.cos(a) * shieldR;
        const hy = Math.sin(a) * shieldR;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('INVULNERABLE', 0, -shieldR - 8);
      ctx.restore();
    } else if ((e.staggerTimer ?? 0) > 0) {
      // Post-Setpiece Stagger Punish halo (+35% damage taken)
      ctx.save();
      ctx.translate(e.x, e.y);
      const fracR = e.radius + 18;
      const pulse = 0.65 + 0.3 * Math.sin(world.totalTime * 16);
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.0;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, fracR, -world.totalTime * 2.4, -world.totalTime * 2.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FDE047';
      ctx.fillText('STAGGERED · +35% DMG', 0, -fracR - 8);
      ctx.restore();
    } else if ((e.spawnWardTimer ?? 0) > 0) {
      // Deep Endless Dark brief Entry Ward (75% DR) shimmer ring
      ctx.save();
      ctx.translate(e.x, e.y);
      const maxW = Math.max(0.5, e.spawnWardMax ?? 1.8);
      const frac = Math.min(1, (e.spawnWardTimer ?? 0) / maxW);
      const wardR = e.radius + 14;
      const pulse = 0.45 + 0.25 * Math.sin(world.totalTime * 11);
      ctx.strokeStyle = `rgba(192, 132, 252, ${(pulse * (0.55 + frac * 0.45)).toFixed(2)})`;
      ctx.fillStyle = `rgba(139, 92, 246, ${(0.08 * frac).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, wardR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    let sprite = atlas.units[e.kind];
    if (e.kind === 'boss_nyx_void') {
      const tier = e.bossEvolutionTier ?? 1;
      if (tier >= 5 && atlas.units.boss_nyx_ascendant?.ready) {
        sprite = atlas.units.boss_nyx_ascendant;
      } else if (tier >= 3 && atlas.units.boss_nyx_awakened?.ready) {
        sprite = atlas.units.boss_nyx_awakened;
      }
    } else if (e.kind === 'boss_solarius_light') {
      if (e.phase === 3 && atlas.units.boss_solarius_zenith?.ready) {
        sprite = atlas.units.boss_solarius_zenith;
      } else if (e.phase === 2 && atlas.units.boss_solarius_choir?.ready) {
        sprite = atlas.units.boss_solarius_choir;
      }
    } else if (e.kind === 'boss_maw_leviathan') {
      if (e.phase === 3 && atlas.units.boss_maw_frenzy?.ready) {
        sprite = atlas.units.boss_maw_frenzy;
      } else if (e.phase === 2 && atlas.units.boss_maw_awakened?.ready) {
        sprite = atlas.units.boss_maw_awakened;
      }
    }
    const flash = e.hitFlash > 0;

    const burnScratch = e.igniteTimer > 0 && sprite && sprite.ready ? getBurnScratch() : null;
    if (burnScratch && sprite && sprite.ready) {
      // Composite the enemy sprite into our reusable scratch canvas, then clip an animated
      // flaming firelight wash strictly to the model's exact silhouette (`source-atop`).
      const halfBox = Math.min(
        BURN_SCRATCH_SIZE * 0.5 - 4,
        Math.ceil(Math.max(e.radius * 2.45, handler.isBoss ? 196 : 86))
      );
      const cx = BURN_SCRATCH_SIZE * 0.5;
      const cy = BURN_SCRATCH_SIZE * 0.5;
      const bctx = burnScratch.ctx;

      bctx.save();
      bctx.globalCompositeOperation = 'source-over';
      bctx.globalAlpha = 1;
      bctx.clearRect(cx - halfBox, cy - halfBox, halfBox * 2, halfBox * 2);
      bctx.translate(cx, cy);
      handler.drawSprite(bctx, e, sprite, flash, world.totalTime);

      // Animated rising firelight & scorched-ember sheen clipped strictly to the sprite's pixels
      const tNow = world.totalTime;
      const fadeInOut = Math.min(1, e.igniteTimer / 0.35);
      const flicker = 0.8 + 0.2 * Math.sin(tNow * 12.5 + e.id * 1.9);
      const span = Math.max(24, e.radius * 1.35);
      const scroll = ((tNow * 1.45 + e.id * 0.37) % 1) * span * 1.4;

      bctx.globalCompositeOperation = 'source-atop';

      // Base warm ember glow clinging along the hull
      const baseWash = bctx.createRadialGradient(0, span * 0.22, span * 0.1, 0, 0, span * 1.25);
      baseWash.addColorStop(0, `rgba(255, 198, 92, ${(0.34 * flicker * fadeInOut).toFixed(3)})`);
      baseWash.addColorStop(0.55, `rgba(234, 88, 12, ${(0.28 * flicker * fadeInOut).toFixed(3)})`);
      baseWash.addColorStop(1, `rgba(153, 27, 27, ${(0.18 * fadeInOut).toFixed(3)})`);
      bctx.fillStyle = baseWash;
      bctx.fillRect(-halfBox, -halfBox, halfBox * 2, halfBox * 2);

      // Scrolling bright fire-lick shimmer bands rising across wings & fuselage
      const bandY = span * 0.85 - scroll;
      const bandGrad = bctx.createLinearGradient(-span * 0.35, bandY + span * 0.55, span * 0.35, bandY - span * 0.55);
      bandGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
      bandGrad.addColorStop(0.38, `rgba(251, 146, 60, ${(0.34 * fadeInOut).toFixed(3)})`);
      bandGrad.addColorStop(0.54, `rgba(254, 240, 138, ${(0.46 * flicker * fadeInOut).toFixed(3)})`);
      bandGrad.addColorStop(0.7, `rgba(249, 115, 22, ${(0.26 * fadeInOut).toFixed(3)})`);
      bandGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      bctx.fillStyle = bandGrad;
      bctx.fillRect(-halfBox, -halfBox, halfBox * 2, halfBox * 2);

      // Secondary subtle flame reflection licking the upper silhouette
      drawPainterlyFlameStamp(
        bctx,
        Math.sin(tNow * 5 + e.id) * e.radius * 0.24,
        e.radius * 0.45,
        e.radius * 1.85,
        1.45,
        Math.sin(tNow * 6 + e.id) * 0.14,
        tNow,
        e.id * 3 + 7,
        0.48 * fadeInOut
      );

      bctx.restore();

      ctx.drawImage(
        burnScratch.canvas,
        cx - halfBox,
        cy - halfBox,
        halfBox * 2,
        halfBox * 2,
        e.x - halfBox,
        e.y - halfBox,
        halfBox * 2,
        halfBox * 2
      );
    } else {
      ctx.save();
      ctx.translate(e.x, e.y);

      if (sprite && sprite.ready) {
        handler.drawSprite(ctx, e, sprite, flash, world.totalTime);
      } else {
        ctx.rotate(e.angle);
        handler.drawProceduralFallback(ctx, e, flash);
      }

      ctx.restore();
    }

    // Bastion British Shorthair: Rotating Frontal Solar Shield Arc (deflects non-piercing frontal fire)
    if (
      e.kind === 'light_bastion_shorthair' &&
      e.shieldArcAngle !== undefined &&
      e.shieldArcHalf !== undefined
    ) {
      const sR = e.radius + 10;
      const a0 = e.shieldArcAngle - e.shieldArcHalf;
      const a1 = e.shieldArcAngle + e.shieldArcHalf;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Soft golden barrier aura
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sR, a0, a1);
      ctx.stroke();

      // Solid gilded-ivory shield plate arc
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(0, 0, sR, a0, a1);
      ctx.stroke();

      // Crisp inner ivory highlight
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, sR - 1.5, a0 + 0.08, a1 - 0.08);
      ctx.stroke();

      // Riveted brass end-caps marking exact deflecting arc limits
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.2;
      for (const capA of [a0, a1]) {
        ctx.beginPath();
        ctx.arc(Math.cos(capA) * sR, Math.sin(capA) * sR, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Slipstream-trailing painterly flame licks, feathered charcoal smoke & embers over burning enemies
    if (e.igniteTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const tNow = world.totalTime;
      const fadeOut = Math.min(1, e.igniteTimer / 0.35);
      const baseScale = handler.isBoss ? 1.28 : e.isElite ? 1.05 : 0.88;

      // Blend upward buoyancy with aircraft slipstream (-vx, -vy) so flames stream naturally behind moving planes
      const spd = Math.hypot(e.vx, e.vy);
      const trailX = spd > 18 ? (-e.vx / spd) * Math.min(1, spd / 150) * 0.72 : 0;
      const trailY = -0.78 + (spd > 18 ? (-e.vy / spd) * Math.min(1, spd / 150) * 0.55 : 0);
      const trailLen = Math.hypot(trailX, trailY) || 1;
      const dirX = trailX / trailLen;
      const dirY = trailY / trailLen;
      // Angle for drawPainterlyFlameStamp (where angle = 0 points straight along -Y)
      const slipAngle = Math.atan2(dirX, -dirY);

      // Soft feathered charcoal oil-smoke puffs trailing along the slipstream
      const smokeCount = handler.isBoss ? 3 : 2;
      for (let sm = 0; sm < smokeCount; sm += 1) {
        const sc = (tNow * 0.78 + e.id * 0.41 + sm * (1 / smokeCount)) % 1;
        const driftDist = e.radius * 0.25 + sc * (e.radius * 0.95 + 24);
        const sideWobble = Math.sin(e.id * 1.9 + sm * 2.4 + sc * 4.2) * (4 + sc * 7);
        const smx = dirX * driftDist - dirY * sideWobble;
        const smy = dirY * driftDist + dirX * sideWobble;
        const smSize = (18 + sc * 22) * baseScale;
        const smAlpha = Math.sin(sc * Math.PI) * 0.42 * fadeOut;
        drawSoftBurnSmoke(ctx, smx, smy, smSize, smAlpha);
      }

      // Varied pre-painted flame licks anchored around fuselage & wing-roots (not a stiff flat line)
      const flameAnchors: ReadonlyArray<readonly [number, number, number, number]> = handler.isBoss
        ? [
            [-0.48, 0.16, 0.82, -0.14],
            [-0.18, -0.14, 1.0, -0.05],
            [0.16, 0.08, 0.96, 0.06],
            [0.46, -0.06, 0.8, 0.15],
            [0.0, 0.28, 0.86, 0.0],
          ]
        : [
            [-0.42, 0.12, 0.82, -0.12],
            [0.04, -0.08, 1.0, 0.02],
            [0.4, 0.14, 0.8, 0.13],
          ];

      for (let fi = 0; fi < flameAnchors.length; fi += 1) {
        const [ax, ay, sizeMult, angBias] = flameAnchors[fi];
        const fx = ax * e.radius;
        const fy = ay * e.radius;
        const flameH = (18 + e.radius * 0.52) * sizeMult * baseScale;
        const wobble = Math.sin(tNow * (6.5 + fi) + e.id * 1.7 + fi * 2.1) * 0.08;
        drawPainterlyFlameStamp(
          ctx,
          fx,
          fy,
          flameH,
          1.12,
          slipAngle + angBias + wobble,
          tNow,
          e.id * 13 + fi * 5,
          0.74 * fadeOut
        );
      }

      // Crisp warm ember sparks peeling off into the slipstream
      const sparkCount = handler.isBoss ? 5 : 3;
      for (let si = 0; si < sparkCount; si += 1) {
        const cycle = (tNow * 1.45 + e.id * 0.37 + si * (1 / sparkCount)) % 1;
        const dist = e.radius * 0.2 + cycle * (e.radius * 1.05 + 22);
        const lateral = Math.sin(e.id * 2.3 + si * 2.7 + cycle * 4.6) * e.radius * 0.56;
        const sx = dirX * dist - dirY * lateral;
        const sy = dirY * dist + dirX * lateral;
        const alpha = (1 - cycle * cycle) * 0.82 * fadeOut;
        ctx.fillStyle =
          cycle < 0.3
            ? `rgba(255, 248, 220, ${alpha.toFixed(3)})`
            : si % 2 === 0
              ? `rgba(253, 224, 130, ${alpha.toFixed(3)})`
              : `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (1 - cycle * 0.52) * (handler.isBoss ? 2.2 : 1.65), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Cryo Rime visual overlay: faceted cyan-white frost shards growing around hull + crystal stack pips (1-5)
    const hasRime = (e.rimeStacks ?? 0) > 0 && (e.rimeTimer ?? 0) > 0;
    const hasCorroded = (e.corrodedStacks ?? 0) > 0 && (e.corrodedTimer ?? 0) > 0;
    if (hasRime) {
      const stacks = Math.min(5, e.rimeStacks ?? 0);
      const shardCount = Math.min(6, 1 + stacks);
      const pulse = stacks >= 4 ? 0.88 + 0.12 * Math.sin(world.totalTime * 16 + e.id) : 1;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Subtle translucent frost-glaze wash + rim aura around chilled hull
      ctx.fillStyle = `rgba(186, 230, 253, ${(0.07 + stacks * 0.032).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.94, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(103, 232, 249, ${(0.24 + stacks * 0.1).toFixed(2)})`;
      ctx.lineWidth = 1.6 + stacks * 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.96, 0, Math.PI * 2);
      ctx.stroke();

      // Crystalline frost fracture lines across the hull at 2+ stacks
      if (stacks >= 2) {
        const crackCount = Math.min(4, stacks);
        ctx.strokeStyle =
          stacks >= 4
            ? `rgba(236, 254, 255, ${(0.52 * pulse).toFixed(2)})`
            : 'rgba(186, 230, 253, 0.36)';
        ctx.lineWidth = stacks >= 4 ? 1.15 : 0.9;
        ctx.beginPath();
        for (let ci = 0; ci < crackCount; ci += 1) {
          const ca = (ci / crackCount) * Math.PI * 2 + (e.id % 5) * 0.65;
          const r1 = e.radius * 0.22;
          const r2 = e.radius * 0.56;
          const r3 = e.radius * 0.88;
          ctx.moveTo(Math.cos(ca) * r1, Math.sin(ca) * r1);
          ctx.lineTo(Math.cos(ca + 0.24) * r2, Math.sin(ca + 0.24) * r2);
          ctx.lineTo(Math.cos(ca - 0.12) * r3, Math.sin(ca - 0.12) * r3);
        }
        ctx.stroke();
      }

      // Faceted crystalline ice spikes sprouting around hull perimeter
      for (let si = 0; si < shardCount; si += 1) {
        const a = (si / shardCount) * Math.PI * 2 + (e.id % 7) * 0.45;
        const baseR = e.radius * 0.78;
        const spikeLen = (6.5 + stacks * 1.9) * (handler.isBoss ? 1.45 : 1) * pulse;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = stacks >= 4 ? 'rgba(224, 242, 254, 0.88)' : 'rgba(186, 230, 253, 0.82)';
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(baseR + spikeLen, 0);
        ctx.lineTo(baseR - 1, -3.2);
        ctx.lineTo(baseR - 3, 0);
        ctx.lineTo(baseR - 1, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Shimmering Shatter-ready 4-point frost glint at 4-5 stacks
      if (stacks >= 4) {
        const gAngle = world.totalTime * 1.8 + e.id;
        const gx = Math.cos(gAngle) * e.radius * 0.45;
        const gy = Math.sin(gAngle) * e.radius * 0.45;
        const gs = (4.5 + (stacks - 3) * 1.8) * pulse;
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(gx - gs, gy);
        ctx.lineTo(gx + gs, gy);
        ctx.moveTo(gx, gy - gs);
        ctx.lineTo(gx, gy + gs);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp cyan-ice diamond Rime stack pips
      const pipSpacing = 8.4;
      const startX = e.x - ((stacks - 1) * pipSpacing) * 0.5;
      const pipY = e.y + e.radius + (handler.isBoss ? 14 : 9);
      ctx.save();
      for (let pi = 0; pi < stacks; pi += 1) {
        const px = startX + pi * pipSpacing;
        const sz = (stacks >= 4 ? 3.8 : 3.2) * pulse;
        ctx.save();
        ctx.translate(px, pipY);
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = stacks >= 4 ? '#ECFEFF' : '#67E8F9';
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 1.0;
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
        ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();
    }

    // Frozen crystalline ice shell (non-boss hard CC)
    const isFrozen = (e.frozenTimer ?? 0) > 0;
    const isFrostbound = (e.frostboundTimer ?? 0) > 0;
    const isFreezeImmune =
      ((e.freezeDrLevel ?? 0) >= 3 && (e.freezeDrTimer ?? 0) > 0) ||
      (e.frostboundImmunityTimer ?? 0) > 0;
    if (isFrozen) {
      const fr = e.radius * 1.18;
      const shimmer = 0.65 + 0.35 * Math.sin(world.totalTime * 7 + e.id * 1.9);
      ctx.save();
      ctx.translate(e.x, e.y);

      // Build beveled hexagonal crystal silhouette
      const hexPts: Array<[number, number]> = [];
      for (let hi = 0; hi < 6; hi += 1) {
        const ha = (hi / 6) * Math.PI * 2 + Math.PI / 6;
        const radScale = hi % 2 === 0 ? 1.04 : 0.94;
        hexPts.push([Math.cos(ha) * fr * radScale, Math.sin(ha) * fr * radScale]);
      }

      // Translucent multi-stop glacial body gradient
      const iceGrad = ctx.createLinearGradient(-fr, -fr, fr, fr);
      iceGrad.addColorStop(0, 'rgba(236, 254, 255, 0.56)');
      iceGrad.addColorStop(0.45, 'rgba(125, 211, 252, 0.34)');
      iceGrad.addColorStop(1, 'rgba(14, 116, 144, 0.44)');
      ctx.fillStyle = iceGrad;
      ctx.beginPath();
      for (let hi = 0; hi < 6; hi += 1) {
        if (hi === 0) ctx.moveTo(hexPts[hi][0], hexPts[hi][1]);
        else ctx.lineTo(hexPts[hi][0], hexPts[hi][1]);
      }
      ctx.closePath();
      ctx.fill();

      // Sunlit upper-left beveled crystal facet wedge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, -fr * 0.12);
      ctx.lineTo(hexPts[3][0], hexPts[3][1]);
      ctx.lineTo(hexPts[4][0], hexPts[4][1]);
      ctx.lineTo(hexPts[5][0], hexPts[5][1]);
      ctx.closePath();
      ctx.fill();

      // Deep cobalt ink rim + crisp glacial white inner highlight edge
      ctx.strokeStyle = 'rgba(12, 74, 110, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let hi = 0; hi < 6; hi += 1) {
        if (hi === 0) ctx.moveTo(hexPts[hi][0], hexPts[hi][1]);
        else ctx.lineTo(hexPts[hi][0], hexPts[hi][1]);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Internal crystalline refraction planes
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(hexPts[4][0] * 0.88, hexPts[4][1] * 0.88);
      ctx.lineTo(0, -fr * 0.12);
      ctx.lineTo(hexPts[1][0] * 0.88, hexPts[1][1] * 0.88);
      ctx.moveTo(hexPts[3][0] * 0.84, hexPts[3][1] * 0.84);
      ctx.lineTo(0, -fr * 0.12);
      ctx.lineTo(hexPts[5][0] * 0.84, hexPts[5][1] * 0.84);
      ctx.stroke();

      // Shimmering 4-point frost glint on upper crystal apex
      const gx = hexPts[4][0] * 0.92;
      const gy = hexPts[4][1] * 0.92;
      const gs = 4.6 * shimmer;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.72 + 0.28 * shimmer).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(gx, gy - gs);
      ctx.lineTo(gx + gs * 0.28, gy - gs * 0.28);
      ctx.lineTo(gx + gs, gy);
      ctx.lineTo(gx + gs * 0.28, gy + gs * 0.28);
      ctx.lineTo(gx, gy + gs);
      ctx.lineTo(gx - gs * 0.28, gy + gs * 0.28);
      ctx.lineTo(gx - gs, gy);
      ctx.lineTo(gx - gs * 0.28, gy - gs * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (isFrostbound) {
      // Boss Frostbound aura: heavy glacial collar indicating -25% bullet emission rate
      const br = e.radius * 1.12;
      const pulse = 0.84 + 0.16 * Math.sin(world.totalTime * 10 + e.id);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = `rgba(125, 211, 252, ${(0.82 * pulse).toFixed(2)})`;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, br + 5, -world.totalTime * 0.8, -world.totalTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // ORD-R11: Visible cracked-frost DR immunity ring whenever Freeze DR level 3 or Frostbound immunity is active
    if (isFreezeImmune && !isFrozen && !isFrostbound) {
      const ir = e.radius * 1.09;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, ir, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, ir + 2.2, 0.25, Math.PI * 2 + 0.25);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Lightning Charge overlay: crackling electric arcs + 1-3 Charge stack pips (crits Discharge)
    const hasCharge = (e.chargeStacks ?? 0) > 0 && (e.chargeTimer ?? 0) > 0;
    if (hasCharge) {
      const cStacks = Math.min(3, e.chargeStacks ?? 0);
      const tNow = world.totalTime;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Jagged multi-segment electric corona arcs (glowing cyan outer halo + white-hot core)
      const arcCount = cStacks + 1;
      for (let ci = 0; ci < arcCount; ci += 1) {
        const phase = Math.floor(tNow * 14 + ci * 2.3 + e.id);
        const a0 = (ci / arcCount) * Math.PI * 2 + tNow * 3.8 + e.id * 0.7;
        const span = 0.75 + (cStacks - 1) * 0.14;
        const rBase = e.radius * 0.84;

        const pts: Array<[number, number]> = [];
        const segs = 4;
        for (let si = 0; si <= segs; si += 1) {
          const f = si / segs;
          const ang = a0 + span * f;
          const jag =
            si === 0 || si === segs
              ? 0
              : Math.sin(phase * 3.17 + si * 2.41 + ci * 1.7) * 0.24 + 0.18;
          const rr = rBase * (1 + jag);
          pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr]);
        }

        // Outer ionized azure corona stroke
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let si = 0; si <= segs; si += 1) {
          if (si === 0) ctx.moveTo(pts[si][0], pts[si][1]);
          else ctx.lineTo(pts[si][0], pts[si][1]);
        }
        ctx.stroke();

        // Crisp white-blue plasma filament core
        ctx.strokeStyle = '#F0F9FF';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Crackling terminal spark bead at leading arc anchor
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(pts[0][0], pts[0][1], 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Electric Charge stack pips above hull
      const cSpacing = 9.0;
      const cStartX = e.x - ((cStacks - 1) * cSpacing) * 0.5;
      const cPipY = e.y - e.radius - (handler.isBoss ? 14 : 9);
      ctx.save();
      for (let pi = 0; pi < cStacks; pi += 1) {
        const px = cStartX + pi * cSpacing;
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px + 1.5, cPipY - 4.2);
        ctx.lineTo(px - 2.4, cPipY + 0.2);
        ctx.lineTo(px + 0.3, cPipY + 0.2);
        ctx.lineTo(px - 1.4, cPipY + 4.4);
        ctx.lineTo(px + 2.5, cPipY - 0.3);
        ctx.lineTo(px - 0.2, cPipY - 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Corrosive visual overlay: sizzling chartreuse hull-melt rim, rising bubbles + acid stack pips (1-5)
    if (hasCorroded) {
      const stacks = Math.min(5, e.corrodedStacks ?? 0);
      const pulse = stacks >= 5 ? 0.86 + 0.14 * Math.sin(world.totalTime * 15 + e.id) : 1;
      ctx.save();
      ctx.translate(e.x, e.y);

      // Sizzling translucent caustic wash rim (+ boiling pressure halo at 4-5 stacks)
      if (stacks >= 4) {
        ctx.fillStyle = `rgba(163, 230, 53, ${(0.07 + (stacks - 3) * 0.045 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.02, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(163, 230, 53, ${(0.24 + stacks * 0.1).toFixed(2)})`;
      ctx.lineWidth = 1.7 + stacks * 0.26;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 1.04, world.totalTime * 1.4 + e.id, world.totalTime * 1.4 + e.id + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Downward-dripping viscous chartreuse acid globules (distinct silhouette vs upward Ignite / radial Rime)
      const dripCount = Math.min(4, 1 + Math.ceil(stacks * 0.65));
      for (let di = 0; di < dripCount; di += 1) {
        const dCycle = (world.totalTime * 1.15 + e.id * 0.53 + di * (1 / dripCount)) % 1;
        const dx = ((di + 0.5) / dripCount - 0.5) * e.radius * 1.25;
        const startY = Math.sqrt(Math.max(0, e.radius * e.radius * 0.72 - dx * dx));
        const dropY = startY + dCycle * (10 + stacks * 2.2);
        const dropAlpha = (1 - dCycle * 0.75) * 0.85;
        ctx.strokeStyle = `rgba(163, 230, 53, ${(dropAlpha * 0.7).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dx, startY - 2);
        ctx.lineTo(dx, dropY);
        ctx.stroke();
        ctx.fillStyle = `rgba(190, 242, 100, ${dropAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx, dropY, 1.85 + (1 - dCycle) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated rising chartreuse acid bubbles clinging to and lifting off the hull
      const bubbleCount = Math.min(6, 2 + stacks);
      for (let bi = 0; bi < bubbleCount; bi += 1) {
        const cycle = (world.totalTime * 1.35 + e.id * 0.41 + bi * (1 / bubbleCount)) % 1;
        const bx = Math.sin(e.id * 1.9 + bi * 2.4 + cycle * 3.1) * e.radius * 0.72;
        const by = e.radius * 0.35 - cycle * (e.radius * 1.25 + 12);
        const br = (2.1 + (bi % 2) * 1.1) * (0.7 + cycle * 0.45) * (handler.isBoss ? 1.35 : 1);
        const alpha = (1 - cycle * 0.85) * 0.88;
        ctx.fillStyle = `rgba(132, 204, 22, ${(alpha * 0.45).toFixed(2)})`;
        ctx.strokeStyle = `rgba(190, 242, 100, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(236, 252, 203, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx - br * 0.28, by - br * 0.28, Math.max(0.6, br * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Glowing lime-green Corroded droplet stack pips (stacked neatly below Rime if both active)
      const pipSpacing = 8.4;
      const startX = e.x - ((stacks - 1) * pipSpacing) * 0.5;
      const pipY = e.y + e.radius + (handler.isBoss ? 14 : 9) + (hasRime ? 8.5 : 0);
      ctx.save();
      for (let pi = 0; pi < stacks; pi += 1) {
        const px = startX + pi * pipSpacing;
        const pr = (stacks >= 5 ? 2.5 : 2.15) * pulse;
        ctx.fillStyle = stacks >= 5 ? '#ECFCCB' : '#A3E635';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(px, pipY, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Compact Armor + HP bars & Enemy Level readout (Act Bosses & Minibosses use the top HUD Boss bar)
    if (!handler.isBoss && !e.isMiniboss) {
      const isTreasure = e.kind === 'treasure_cat';
      const isRival = Boolean(e.isBountyRival);
      const hasIntactArmor = e.maxArmor > 0 && e.armor > 0;
      const bw = isRival ? 90 : isTreasure ? 76 : Math.max(40, e.radius * 1.9);
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (isRival ? 36 : isTreasure ? 32 : 26);
      const showHpBar =
        e.isElite || isRival || isTreasure || e.hp < e.maxHp || hasIntactArmor || e.armorBrokenTimer > 0;
      if (showHpBar) {
        const barH = isRival ? 6.5 : isTreasure ? 5.5 : 4.5;
        ctx.fillStyle = 'rgba(11, 17, 30, 0.9)';
        ctx.fillRect(bx, by, bw, barH);
        if (isRival) {
          const rivalGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
          rivalGrad.addColorStop(0, '#F43F5E');
          rivalGrad.addColorStop(0.55, '#F59E0B');
          rivalGrad.addColorStop(1, '#FDE047');
          ctx.fillStyle = rivalGrad;
        } else {
          ctx.fillStyle = isTreasure ? '#FDE047' : e.isElite ? '#F59E0B' : '#FB3640';
        }
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), barH);
        if (isRival) {
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, bw, barH);
          // Sleek escape countdown bar seated right below Rival HP bar
          const maxEsc = Math.max(1, e.rivalMaxEscapeTimer ?? 15);
          const escFrac = Math.max(0, Math.min(1, (e.rivalEscapeTimer ?? 0) / maxEsc));
          const timerY = by + barH + 2;
          ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
          ctx.fillRect(bx, timerY, bw, 3.2);
          ctx.fillStyle = escFrac < 0.25 ? '#FB7185' : '#38BDF8';
          ctx.fillRect(bx, timerY, bw * escFrac, 3.2);
        }
      }
      // Riveted steel-silver Armor Shell bar seated directly above HP bar
      if (hasIntactArmor) {
        const armorY = by - 5.5;
        const armorW = bw * Math.max(0, Math.min(1, e.armor / e.maxArmor));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(bx, armorY, bw, 3.8);
        const armorGrad = ctx.createLinearGradient(bx, armorY, bx + bw, armorY);
        armorGrad.addColorStop(0, '#94A3B8');
        armorGrad.addColorStop(0.55, '#E2E8F0');
        armorGrad.addColorStop(1, '#F8FAFC');
        ctx.fillStyle = armorGrad;
        ctx.fillRect(bx, armorY, armorW, 3.8);
        // Subtle rivet divider ticks
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(bx + bw * 0.33, armorY, 1, 3.8);
        ctx.fillRect(bx + bw * 0.66, armorY, 1, 3.8);
      }
      const stageAreaLevel =
        world.activeBounty?.scaling.enemyLevel ??
        world.activeStage?.areaLevel ??
        e.level;
      const levelDiffersFromStage = e.level !== stageAreaLevel;
      const showEnemyLabel =
        isRival ||
        isTreasure ||
        e.isElite ||
        levelDiffersFromStage ||
        e.armorBrokenTimer > 0;
      if (showEnemyLabel) {
        ctx.font = isRival
          ? '700 11px "JetBrains Mono", monospace'
          : '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        const labelY = hasIntactArmor ? by - 9 : by - 5;
        if (isRival) {
          const remSec = Math.max(0, e.rivalEscapeTimer ?? 0).toFixed(1);
          const stolen = world.activeBounty?.rivalStolenCount ?? 0;
          const rivalTag =
            (e.rivalEscapeTimer ?? 0) <= 0
              ? 'RIVAL FLEEING!'
              : stolen > 0
                ? `RIVAL HUNTER · ${remSec}s · ×${stolen}`
                : `RIVAL HUNTER · ${remSec}s`;
          ctx.fillStyle = 'rgba(11, 17, 30, 0.9)';
          ctx.fillText(rivalTag, e.x + 1, labelY + 1);
          ctx.fillStyle = '#FDE047';
          ctx.fillText(rivalTag, e.x, labelY);
        } else {
          ctx.fillStyle = isTreasure
            ? '#FDE047'
            : e.armorBrokenTimer > 0
              ? '#FDE047'
              : e.isElite
                ? '#F5B041'
                : 'rgba(226, 232, 240, 0.85)';
          const tierPrefix = '';
          const brokenSuffix = e.armorBrokenTimer > 0 ? ' · BROKEN' : '';
          let tag = '';
          if (isTreasure) {
            tag = `TREASURE Lv ${e.level}`;
          } else if (e.isElite) {
            tag = `${tierPrefix}ELITE Lv ${e.level}${brokenSuffix}`;
          } else if (levelDiffersFromStage) {
            tag = `${tierPrefix}Lv ${e.level}${brokenSuffix}`;
          } else if (e.armorBrokenTimer > 0) {
            tag = 'BROKEN';
          }
          if (tag) {
            ctx.fillText(tag, e.x, labelY);
          }
        }
      }
    }
  }
}

/**
 * Renders 3-moment cosmetic enemy death sequences:
 * 1. Anticipation: brief white-hot silhouette swell + tremor + contracting ring before detonation.
 * 2. Execution: spinning recoil-tumble wreck + momentary starburst flash right after biome pop.
 * 3. Recovery: shrinking, fading silhouette dissolving into its trailing smoke plume.
 */
export function renderDyingUnits(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  for (let i = 0; i < MAX_DYING_UNITS; i += 1) {
    const du = world.dyingUnits[i];
    if (!du.active) continue;

    const phase = computeDyingUnitPhase(du);
    const sprite = atlas.units[du.kind as keyof typeof atlas.units];
    const drawW = du.isBoss
      ? Math.max(140, du.radius * 2.8)
      : du.isMiniboss
        ? Math.max(82, du.radius * 2.9)
        : Math.max(44, du.radius * 2.6);

    ctx.save();

    if (phase === 'anticipation') {
      const a = Math.min(1, du.age / Math.max(0.01, du.anticipationSec));
      const jitter = (Math.sin(du.age * 210 + i * 3.7) * 2.4) * (du.isBoss ? 1.8 : 1);
      const swell = 1 + a * (du.isBoss ? 0.16 : 0.2);

      ctx.translate(du.x + jitter, du.y - jitter * 0.45);
      ctx.rotate(du.angle);
      ctx.scale(swell, swell * (1 - a * 0.06));

      if (sprite?.ready && sprite.canvas) {
        const drawH = drawW * (sprite.height / Math.max(1, sprite.width));
        const ox = -drawW * sprite.pivotX;
        const oy = -drawH * sprite.pivotY;
        ctx.drawImage(sprite.canvas, ox, oy, drawW, drawH);
        ctx.globalAlpha = 0.45 + a * 0.5;
        ctx.drawImage(sprite.hitFlash, ox, oy, drawW, drawH);
      } else {
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(0, 0, du.radius * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Contracting white-gold pressure ring signaling imminent burst
      ctx.globalAlpha = 0.35 + a * 0.55;
      ctx.strokeStyle = du.isBoss || du.isMiniboss ? '#FEF08A' : '#FFFBEB';
      ctx.lineWidth = du.isBoss ? 3.2 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, du.radius * (1.45 - a * 0.72), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const postDur = Math.max(0.01, du.maxAge - du.anticipationSec);
      const postFrac = Math.min(1, Math.max(0, (du.age - du.anticipationSec) / postDur));
      const shrink =
        phase === 'execution'
          ? 1.05 - (postFrac / 0.62) * 0.38
          : 0.67 - ((postFrac - 0.62) / 0.38) * 0.4;
      const alpha =
        phase === 'execution'
          ? 0.92 - (postFrac / 0.62) * 0.42
          : Math.max(0, 0.5 * (1 - (postFrac - 0.62) / 0.38));

      ctx.translate(du.x, du.y);
      ctx.rotate(du.angle);

      // Brief starburst flash right on the anticipation -> execution pop
      if (postFrac < 0.22) {
        const flashT = 1 - postFrac / 0.22;
        const flashR = du.radius * (1.1 + (1 - flashT) * 1.15);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, flashR);
        grad.addColorStop(0, `rgba(255, 251, 235, ${(flashT * 0.9).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(251, 191, 36, ${(flashT * 0.52).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, flashR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = alpha;
      const tumbleSquash = 1 - Math.abs(Math.sin(du.angle * 1.5)) * 0.16;
      ctx.scale(shrink * tumbleSquash, shrink);

      if (sprite?.ready && sprite.canvas) {
        const drawH = drawW * (sprite.height / Math.max(1, sprite.width));
        const ox = -drawW * sprite.pivotX;
        const oy = -drawH * sprite.pivotY;
        ctx.drawImage(sprite.canvas, ox, oy, drawW, drawH);
        if (postFrac < 0.3) {
          ctx.globalAlpha = alpha * (1 - postFrac / 0.3) * 0.75;
          ctx.drawImage(sprite.hitFlash, ox, oy, drawW, drawH);
        }
      } else {
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(0, 0, du.radius * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
