import { payloadDrawStrength } from './payloadStrength';
import {
  FLOATING_TEXT_CAP,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_PLAYER_BEAMS,
  MAX_SIREN_DROPS,
  MAX_VORTEX_ZONES,
  PARTICLE_CAP,
  PLAYER_BULLET_CAP,
} from '../engineState';
import type { EngineWorldState } from '../engineState';

export function renderVortexZones(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  const tNow = world.totalTime;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const z = world.vortexZones[i];
    if (!z.active) continue;

    const fadeIn = Math.min(1, z.age / 0.18);
    const fadeOut = Math.min(1, Math.max(0, (z.duration - z.age) / 0.35));
    const env = fadeIn * fadeOut;
    if (env <= 0.01) continue;

    const r = z.radius * (0.975 + Math.sin(tNow * 6 + z.seed) * 0.025);
    const spin = tNow * 2.15 + z.seed;
    const eff = env * opacity;
    const arcAlpha = Math.max(0.24, opacity * 0.68) * env;

    ctx.save();
    ctx.translate(z.x, z.y);

    // 1. Dark cobalt-slate grounding shadow so electric filaments stay crisp on bright skies
    //    while keeping center luminance calm so enemy projectiles above remain razor-readable
    const shadowGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.08);
    if (z.overcharged) {
      shadowGrad.addColorStop(0, `rgba(4, 24, 22, ${(0.34 * eff).toFixed(3)})`);
      shadowGrad.addColorStop(0.68, `rgba(6, 36, 32, ${(0.24 * eff).toFixed(3)})`);
      shadowGrad.addColorStop(1, 'rgba(6, 28, 24, 0)');
    } else {
      shadowGrad.addColorStop(0, `rgba(8, 18, 36, ${(0.36 * eff).toFixed(3)})`);
      shadowGrad.addColorStop(0.68, `rgba(12, 28, 52, ${(0.24 * eff).toFixed(3)})`);
      shadowGrad.addColorStop(1, 'rgba(8, 18, 36, 0)');
    }
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // 2. Translucent electromagnetic well wash with Fresnel rim lift
    const grad = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
    if (z.overcharged) {
      grad.addColorStop(0, `rgba(16, 185, 129, ${(0.32 * eff).toFixed(3)})`);
      grad.addColorStop(0.48, `rgba(56, 189, 248, ${(0.14 * eff).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(52, 211, 153, ${(0.18 * eff).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(14, 116, 144, 0)');
    } else {
      grad.addColorStop(0, `rgba(56, 189, 248, ${(0.30 * eff).toFixed(3)})`);
      grad.addColorStop(0.48, `rgba(2, 132, 199, ${(0.13 * eff).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(125, 211, 252, ${(0.17 * eff).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(12, 74, 110, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 3. 6 curved inward-spiraling tapered electromagnetic flux ribbons (glow + crisp filament)
    ctx.lineCap = 'round';
    for (let k = 0; k < 6; k += 1) {
      const a0 = spin * 0.85 + k * (Math.PI / 3);
      const aMid = a0 + 0.68;
      const aIn = a0 + 1.52;
      const x0 = Math.cos(a0) * r * 0.93;
      const y0 = Math.sin(a0) * r * 0.93;
      const xm = Math.cos(aMid) * r * 0.56;
      const ym = Math.sin(aMid) * r * 0.56;
      const x1 = Math.cos(aIn) * r * 0.15;
      const y1 = Math.sin(aIn) * r * 0.15;

      ctx.strokeStyle = z.overcharged
        ? `rgba(16, 185, 129, ${(arcAlpha * 0.34).toFixed(3)})`
        : `rgba(56, 189, 248, ${(arcAlpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(xm, ym, x1, y1);
      ctx.stroke();

      ctx.strokeStyle = z.overcharged
        ? `rgba(167, 243, 208, ${(arcAlpha * 0.72).toFixed(3)})`
        : `rgba(186, 230, 253, ${(arcAlpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(xm, ym, x1, y1);
      ctx.stroke();
    }

    // 4. Orbiting ionized spark motes accelerating inward along spiral pull lines
    for (let m = 0; m < 8; m += 1) {
      const frac = (tNow * 0.92 + z.seed * 0.37 + m * 0.125) % 1;
      const eased = frac * frac;
      const dist = r * (0.94 - eased * 0.78);
      const ang = spin * 1.15 + m * ((Math.PI * 2) / 8) + eased * 1.85;
      const moteAlpha = Math.sin(frac * Math.PI) * arcAlpha * 1.05;
      if (moteAlpha <= 0.02) continue;

      const mx = Math.cos(ang) * dist;
      const my = Math.sin(ang) * dist;
      const trailAng = ang - 0.16;
      const trailDist = Math.min(r * 0.96, dist + 7 + eased * 6);

      ctx.strokeStyle = z.overcharged
        ? `rgba(110, 231, 183, ${(moteAlpha * 0.75).toFixed(3)})`
        : `rgba(125, 211, 252, ${(moteAlpha * 0.75).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(trailAng) * trailDist, Math.sin(trailAng) * trailDist);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.fillStyle = `rgba(240, 249, 255, ${Math.min(1, moteAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.55 + (1 - frac) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 3 rotating inner magnetic induction coil arcs with antique-brass bevels
    for (let k = 0; k < 3; k += 1) {
      const start = spin * 1.2 + k * ((Math.PI * 2) / 3);
      ctx.strokeStyle = `rgba(212, 160, 72, ${(arcAlpha * 0.58).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, start, start + 0.92);
      ctx.stroke();

      ctx.strokeStyle = z.overcharged
        ? `rgba(167, 243, 208, ${(arcAlpha * 0.95).toFixed(3)})`
        : `rgba(224, 242, 254, ${(arcAlpha * 0.95).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, start + 0.04, start + 0.88);
      ctx.stroke();
    }

    // 6. Counter-rotating miniature brass astrolabe / Faraday gimbal core at (0, 0)
    const coreR = Math.min(13.5, Math.max(8.5, r * 0.125));
    const corePulse = 0.88 + 0.12 * Math.sin(tNow * 11 + z.seed);
    ctx.save();
    ctx.rotate(-spin * 1.35);

    // Dark ink gimbal backing ring + machined brass bezel
    ctx.strokeStyle = `rgba(15, 23, 42, ${(arcAlpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(234, 179, 8, ${(arcAlpha * 1.15).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();

    // Crossed glowing Faraday induction ellipses
    ctx.strokeStyle = z.overcharged
      ? `rgba(167, 243, 208, ${(arcAlpha * 1.1).toFixed(3)})`
      : `rgba(224, 242, 254, ${(arcAlpha * 1.1).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 0.88, coreR * 0.4, 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 0.88, coreR * 0.4, -0.45 + spin * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Incandescent core orb + white specular spark
    const coreGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR * 0.65);
    coreGlow.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, arcAlpha * 1.35).toFixed(3)})`);
    coreGlow.addColorStop(
      0.55,
      z.overcharged
        ? `rgba(52, 211, 153, ${Math.min(1, arcAlpha * 1.1).toFixed(3)})`
        : `rgba(56, 189, 248, ${Math.min(1, arcAlpha * 1.1).toFixed(3)})`
    );
    coreGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 0.65 * corePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7. Solid-rimmed 1930s brass vernier compass boundary + 12 graduation ticks + 4 polarity nodes
    const rimRot = -spin * 0.32;
    ctx.strokeStyle = `rgba(15, 23, 42, ${(arcAlpha * 0.62).toFixed(3)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${(arcAlpha * 0.92).toFixed(3)})`
      : `rgba(218, 168, 78, ${(arcAlpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.stroke();

    // Fine inner electric containment hairline
    ctx.strokeStyle = z.overcharged
      ? `rgba(167, 243, 208, ${(arcAlpha * 0.5).toFixed(3)})`
      : `rgba(186, 230, 253, ${(arcAlpha * 0.5).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.2, 0, Math.PI * 2);
    ctx.stroke();

    // 12 brass vernier compass ticks around the perimeter
    ctx.strokeStyle = `rgba(245, 208, 120, ${(arcAlpha * 0.82).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    for (let k = 0; k < 12; k += 1) {
      if (k % 3 === 0) continue; // Cardinal positions carry full riveted polarity nodes
      const a = rimRot + (k / 12) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5));
      ctx.lineTo(Math.cos(a) * (r + 1.4), Math.sin(a) * (r + 1.4));
    }
    ctx.stroke();

    // 4 riveted energized brass polarity nodes
    for (let k = 0; k < 4; k += 1) {
      const a = rimRot + k * (Math.PI * 0.5);
      const nx = Math.cos(a) * (r - 1);
      const ny = Math.sin(a) * (r - 1);
      ctx.fillStyle = `rgba(212, 160, 72, ${Math.min(1, arcAlpha * 1.15).toFixed(3)})`;
      ctx.strokeStyle = `rgba(20, 14, 8, ${(arcAlpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = z.overcharged
        ? `rgba(209, 250, 229, ${Math.min(1, arcAlpha * 1.25).toFixed(3)})`
        : `rgba(224, 242, 254, ${Math.min(1, arcAlpha * 1.25).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(nx, ny, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.55 * env * Math.max(0.45, opacity)).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderMineProximityRings(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.activeMineCount <= 0) return;
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active || b.projectileType !== 'mine' || b.mineTriggerRadius <= 0) continue;

    const armedPulse = b.mineArmed
      ? 0.28 + Math.sin(world.totalTime * 7 + i) * 0.09
      : 0.15;
    const effOpacity = Math.max(0.45, opacity) * payloadDrawStrength(b.visualPower);
    const tr = b.mineTriggerRadius;

    ctx.save();
    ctx.translate(b.x, b.y);

    // Subtle danger-ready under-wash once armed
    if (b.mineArmed) {
      const fillAlpha = (0.045 + Math.sin(world.totalTime * 7 + i) * 0.02) * effOpacity;
      ctx.fillStyle = `rgba(245, 158, 11, ${fillAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer dashed clockwork proximity boundary
    ctx.strokeStyle = b.mineArmed
      ? `rgba(245, 176, 65, ${(armedPulse * effOpacity).toFixed(2)})`
      : `rgba(148, 163, 184, ${(armedPulse * Math.max(0.4, opacity)).toFixed(2)})`;
    ctx.lineWidth = b.mineArmed ? 1.25 : 1.05;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (b.mineArmed) {
      const dialRot = world.totalTime * 0.65 + i;
      ctx.rotate(dialRot);

      // 8-tick clockwork vernier dial (4 major cardinal + 4 minor intercardinal)
      ctx.beginPath();
      for (let t = 0; t < 8; t += 1) {
        const a = (t / 8) * Math.PI * 2;
        const major = t % 2 === 0;
        const inner = tr - (major ? 5.2 : 2.8);
        const outer = tr + (major ? 3.0 : 1.2);
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      }
      ctx.stroke();

      // Rotating brass acoustic-sensor sweep arc
      ctx.strokeStyle = `rgba(254, 240, 138, ${(armedPulse * 1.15 * effOpacity).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, tr - 1.5, 0, 0.58);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function traceOrganicFuelSlick(
  ctx: CanvasRenderingContext2D,
  radius: number,
  seed: number,
  time: number,
  amp = 0.085
): void {
  const segs = 24;
  const ptsX = new Array<number>(segs);
  const ptsY = new Array<number>(segs);
  for (let k = 0; k < segs; k += 1) {
    const a = (k / segs) * Math.PI * 2;
    const lobe =
      Math.sin(a * 2 + seed * 1.13) * 0.42 +
      Math.cos(a * 3 - seed * 0.77) * 0.34 +
      Math.sin(a * 5 + seed * 2.11) * 0.16 +
      Math.sin(a * 4 + time * 1.9 + seed) * 0.14;
    const rad = radius * (0.945 + lobe * amp);
    ptsX[k] = Math.cos(a) * rad;
    ptsY[k] = Math.sin(a) * rad;
  }

  ctx.beginPath();
  const lastX = (ptsX[segs - 1] + ptsX[0]) * 0.5;
  const lastY = (ptsY[segs - 1] + ptsY[0]) * 0.5;
  ctx.moveTo(lastX, lastY);
  for (let k = 0; k < segs; k += 1) {
    const next = (k + 1) % segs;
    const mx = (ptsX[k] + ptsX[next]) * 0.5;
    const my = (ptsY[k] + ptsY[next]) * 0.5;
    ctx.quadraticCurveTo(ptsX[k], ptsY[k], mx, my);
  }
  ctx.closePath();
}

export function renderBlastRings(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) continue;
    const t = ring.age / ring.maxAge;
    const r = ring.maxRadius * (0.32 + 0.68 * (1 - Math.pow(1 - t, 2)));
    const baseAlpha =
      Math.max(0, 1 - t) * (ring.isFriendly ? world.playerProjectileOpacity : 1) * payloadDrawStrength(ring.strength);

    ctx.save();
    ctx.translate(ring.x, ring.y);

    if (ring.shape === 'hex') {
      // Crystalline rotating double-hexagon frost pulse with 6 snowflake vertex ticks
      const rot = t * 0.45 + i * 0.52;
      ctx.rotate(rot);
      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.4);
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * r;
        const hy = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // Inner bright frost-white hex facet + vertex ticks
      ctx.globalAlpha = baseAlpha * 0.68;
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * r * 0.82;
        const hy = Math.sin(a) * r * 0.82;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * (r * 0.86), Math.sin(a) * (r * 0.86));
        ctx.lineTo(Math.cos(a) * (r * 1.09), Math.sin(a) * (r * 1.09));
      }
      ctx.stroke();
    } else if (ring.shape === 'clap') {
      // Glacial Pincers focal clap: crisp faceted diamond shockwave + X-cross glacial flash
      ctx.globalAlpha = baseAlpha * 0.88;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.8 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      // Inner cyan ring & 4-point glacial scissor flash
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.0 * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2 * (1 - t * 0.5);
      const flare = r * (0.95 - t * 0.25);
      ctx.beginPath();
      ctx.moveTo(-flare * 0.7, -flare * 0.7);
      ctx.lineTo(flare * 0.7, flare * 0.7);
      ctx.moveTo(flare * 0.7, -flare * 0.7);
      ctx.lineTo(-flare * 0.7, flare * 0.7);
      ctx.stroke();
    } else if (ring.shape === 'acid') {
      // Organic wobbling caustic splash ring + sizzling satellite acid droplets
      const pts = 14;
      ctx.globalAlpha = baseAlpha * 0.78;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5 * (1 - t * 0.42);
      ctx.beginPath();
      for (let k = 0; k <= pts; k += 1) {
        const a = (k / pts) * Math.PI * 2;
        const wob = 1 + Math.sin(a * 5 + i * 1.7 + t * 6) * 0.085;
        const px = Math.cos(a) * r * wob;
        const py = Math.sin(a) * r * wob;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Bright lime inner splatter droplets
      ctx.fillStyle = '#D9F99D';
      ctx.globalAlpha = baseAlpha * 0.85;
      for (let d = 0; d < 6; d += 1) {
        const a = (d / 6) * Math.PI * 2 + i * 0.9 + t * 0.5;
        const dr = r * (0.92 + (d % 2) * 0.14);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dr, Math.sin(a) * dr, Math.max(1.2, 2.8 * (1 - t * 0.6)), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ring.shape === 'flak') {
      // Flak Airburst: charcoal flak-soot cloud halo + antique-gold ring + 8 radial shrapnel burst needles
      ctx.globalAlpha = baseAlpha * 0.42;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 6.2 * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.6 * (1 - t * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + i * 0.4;
        const inner = r * (0.68 + t * 0.14);
        const outer = r * (1.06 + (k % 2) * 0.12);
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      }
      ctx.stroke();
    } else if (ring.shape === 'napalm') {
      // Napalm Canister Rupture: charred oil-soot wave + organic splashing fuel crest + flying liquid fire drops
      ctx.globalAlpha = baseAlpha * 0.44;
      ctx.strokeStyle = '#29120B';
      ctx.lineWidth = 7.5 * (1 - t * 0.35);
      traceOrganicFuelSlick(ctx, r * 0.96, i * 1.37, t * 2.5, 0.085);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.88;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.6 * (1 - t * 0.42);
      traceOrganicFuelSlick(ctx, r, i * 1.37, t * 2.5, 0.092);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.8 * (1 - t * 0.5);
      traceOrganicFuelSlick(ctx, r * 0.84, i * 1.37 + 0.5, t * 2.5, 0.06);
      ctx.stroke();

      // Splashing incandescent fuel globules arcing outward from rupture
      for (let d = 0; d < 8; d += 1) {
        const da = (d / 8) * Math.PI * 2 + i * 0.73 + (d % 2) * 0.18;
        const dr = r * (0.94 + t * 0.24 + (d % 3) * 0.06);
        const gx = Math.cos(da) * dr;
        const gy = Math.sin(da) * dr;
        const gr = Math.max(1.2, (3.2 - t * 2.1) * (d % 2 === 0 ? 1.15 : 0.82));
        ctx.globalAlpha = baseAlpha * 0.9;
        ctx.fillStyle = d % 2 === 0 ? '#FEF08A' : '#FB923C';
        ctx.beginPath();
        ctx.ellipse(gx, gy, gr * 1.45, gr * 0.82, da, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ring.shape === 'mine') {
      // Clockwork Sky-Mine: twin heavy machined-brass shock rings + 6 Hertz-horn detonation spikes
      ctx.globalAlpha = baseAlpha * 0.86;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.0 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.74;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.globalAlpha = baseAlpha * 0.88;
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 + i * 0.35;
        const tipR = r * 1.16;
        const baseR = r * 0.94;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
        ctx.lineTo(Math.cos(a - 0.08) * baseR, Math.sin(a - 0.08) * baseR);
        ctx.lineTo(Math.cos(a + 0.08) * baseR, Math.sin(a + 0.08) * baseR);
        ctx.closePath();
        ctx.fill();
      }
    } else if (ring.shape === 'vortex') {
      // Magneto-Snare deployment: concentric electromagnetic wave + 4 inward-pulling flux chevrons
      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.78;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const chevR = r * (1.02 - t * 0.25);
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + t * 0.8;
        const tipX = Math.cos(a) * (chevR - 9);
        const tipY = Math.sin(a) * (chevR - 9);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * chevR, Math.sin(a - 0.14) * chevR);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(Math.cos(a + 0.14) * chevR, Math.sin(a + 0.14) * chevR);
        ctx.stroke();
      }
    } else if (ring.shape === 'magma') {
      // Magma Mortar: jagged 12-vertex volcanic caldera fissure ring
      const pts = 12;
      ctx.globalAlpha = baseAlpha * 0.55;
      ctx.strokeStyle = '#291512';
      ctx.lineWidth = 5.4 * (1 - t * 0.35);
      ctx.beginPath();
      for (let k = 0; k <= pts; k += 1) {
        const a = (k / pts) * Math.PI * 2 + i * 0.3;
        const jag = k % 2 === 0 ? 1.07 : 0.91;
        const px = Math.cos(a) * r * jag;
        const py = Math.sin(a) * r * jag;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.9;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.6 * (1 - t * 0.4);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.86;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ring.shape === 'siren') {
      // Dive-Siren Impact: double anvil-impact concussion ring + 4 brass optical sightline ticks
      ctx.globalAlpha = baseAlpha * 0.88;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.4 * (1 - t * 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.9;
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.8 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8 * (1 - t * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * (r * 0.55), Math.sin(a) * (r * 0.55));
        ctx.lineTo(Math.cos(a) * (r * 1.18), Math.sin(a) * (r * 1.18));
      }
      ctx.stroke();
    } else {
      ctx.globalAlpha = baseAlpha * 0.72;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.2 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (world.projectileOutlines) {
      ctx.globalAlpha = baseAlpha * 0.58;
      ctx.strokeStyle = ring.isFriendly ? '#4ADE80' : '#F87171';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderArcBolts(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;

  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) continue;

    const lifeFrac = Math.max(0, 1 - bolt.age / bolt.maxAge);
    const alpha = lifeFrac * opacity;
    const dx = bolt.x2 - bolt.x1;
    const dy = bolt.y2 - bolt.y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const segs = Math.max(4, Math.min(7, Math.round(dist / 24)));
    // Slight high-frequency crackle flicker while the chain arc dissipates
    const flicker = Math.floor(world.totalTime * 30) * 1.9;

    const ptsX: number[] = [bolt.x1];
    const ptsY: number[] = [bolt.y1];
    for (let s = 1; s < segs; s += 1) {
      const frac = s / segs;
      const jitter =
        Math.sin(bolt.seed + flicker + s * 5.3) * Math.min(16, dist * 0.16);
      ptsX.push(bolt.x1 + dx * frac + nx * jitter);
      ptsY.push(bolt.y1 + dy * frac + ny * jitter);
    }
    ptsX.push(bolt.x2);
    ptsY.push(bolt.y2);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceMain = () => {
      ctx.beginPath();
      ctx.moveTo(ptsX[0], ptsY[0]);
      for (let s = 1; s < ptsX.length; s += 1) {
        ctx.lineTo(ptsX[s], ptsY[s]);
      }
    };

    // Secondary forked electric branch off midpoint
    const midIdx = Math.max(1, Math.floor(segs * 0.5));
    const branchSign = Math.sin(bolt.seed * 2.3) >= 0 ? 1 : -1;
    const branchLen = Math.min(28, dist * 0.28);
    const bx1 = ptsX[midIdx];
    const by1 = ptsY[midIdx];
    const bx2 = bx1 + (dx / dist) * (branchLen * 0.55) + nx * branchSign * (branchLen * 0.58);
    const by2 = by1 + (dy / dist) * (branchLen * 0.55) + ny * branchSign * (branchLen * 0.58);
    const bx3 = bx2 + (dx / dist) * (branchLen * 0.45) + nx * branchSign * (branchLen * 0.25);
    const by3 = by2 + (dy / dist) * (branchLen * 0.45) + ny * branchSign * (branchLen * 0.25);

    if (world.projectileOutlines) {
      ctx.globalAlpha = alpha * 0.52;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 5.6;
      traceMain();
      ctx.stroke();
    }

    // Outer electric cobalt/emerald plasma aura
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = bolt.overcharged ? '#34D399' : '#0EA5E9';
    ctx.lineWidth = 6.0;
    traceMain();
    ctx.stroke();

    // Crisp mid electric lightning channel + twin side forks
    ctx.globalAlpha = alpha * 0.94;
    ctx.strokeStyle = bolt.overcharged ? '#6EE7B7' : '#38BDF8';
    ctx.lineWidth = 2.6;
    traceMain();
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.lineTo(bx2, by2);
    ctx.lineTo(bx3, by3);
    ctx.stroke();

    // Opposite secondary micro-spur
    if (ptsX.length >= 4) {
      const sIdx = Math.max(1, midIdx - 1);
      const spLen = branchLen * 0.62;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(ptsX[sIdx], ptsY[sIdx]);
      ctx.lineTo(
        ptsX[sIdx] + (dx / dist) * (spLen * 0.45) - nx * branchSign * (spLen * 0.65),
        ptsY[sIdx] + (dy / dist) * (spLen * 0.45) - ny * branchSign * (spLen * 0.65)
      );
      ctx.stroke();
    }

    // Razor white-hot lightning core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#F0F9FF';
    ctx.lineWidth = 1.25;
    traceMain();
    ctx.stroke();

    // Bright 4-point electric discharge star burst at destination target
    const starR = (7.2 + lifeFrac * 3.5) * lifeFrac;
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.moveTo(bolt.x2, bolt.y2 - starR);
    ctx.lineTo(bolt.x2 + starR * 0.24, bolt.y2 - starR * 0.24);
    ctx.lineTo(bolt.x2 + starR, bolt.y2);
    ctx.lineTo(bolt.x2 + starR * 0.24, bolt.y2 + starR * 0.24);
    ctx.lineTo(bolt.x2, bolt.y2 + starR);
    ctx.lineTo(bolt.x2 - starR * 0.24, bolt.y2 + starR * 0.24);
    ctx.lineTo(bolt.x2 - starR, bolt.y2);
    ctx.lineTo(bolt.x2 - starR * 0.24, bolt.y2 - starR * 0.24);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

export function renderPlayerBeams(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const opacity = world.playerProjectileOpacity;
  // Carbon-Arc stacks 3 luminous passes (bloom + beam + white-hot core) and often
  // overlaps across rapid/multishot casts, so apply a steeper perceptual curve
  // below 100% so lowering Bullet Opacity truly tames beam glare while keeping 100% identical.
  const beamOpacity = opacity >= 0.99 ? 1 : Math.pow(opacity, 2.05);
  const bloomOpacityMult = 0.38 * opacity;
  const bloomWidthMult = 1.35 + 0.75 * opacity;
  const coreOpacityMult = 0.65 + 0.35 * opacity;

  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const beam = world.playerBeams[i];
    if (!beam.active || beam.ptCount < 2) continue;

    const lifeFrac = Math.max(0, 1 - beam.age / Math.max(0.01, beam.maxAge));
    const strength = payloadDrawStrength(beam.visualPower);
    const alpha = lifeFrac * beamOpacity * strength;
    const width = beam.width * (0.45 + 0.55 * lifeFrac) * strength;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceBeam = () => {
      ctx.beginPath();
      ctx.moveTo(beam.ptsX[0], beam.ptsY[0]);
      for (let p = 1; p < beam.ptCount; p += 1) {
        ctx.lineTo(beam.ptsX[p], beam.ptsY[p]);
      }
    };

    if (world.projectileOutlines) {
      ctx.globalAlpha = alpha * 0.54;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = width + 4.5;
      traceBeam();
      ctx.stroke();
    }

    // Outer warm searchlight carbon-arc bloom (fades rapidly as opacity drops)
    ctx.globalAlpha = alpha * bloomOpacityMult;
    ctx.strokeStyle = beam.overcharged ? '#34D399' : '#F59E0B';
    ctx.lineWidth = width * bloomWidthMult;
    traceBeam();
    ctx.stroke();

    // Primary incandescent brass-gold searchlight beam
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = beam.overcharged ? '#6EE7B7' : '#FDE047';
    ctx.lineWidth = width;
    traceBeam();
    ctx.stroke();

    // Razor white-hot carbon-arc filament core
    ctx.globalAlpha = alpha * coreOpacityMult;
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(1.5, width * 0.36);
    traceBeam();
    ctx.stroke();

    // Traveling ionized optical glint pulses along the first shaft segment
    if (opacity > 0.25) {
      const segDx = beam.ptsX[1] - beam.ptsX[0];
      const segDy = beam.ptsY[1] - beam.ptsY[0];
      const segLen = Math.hypot(segDx, segDy);
      if (segLen > 36) {
        const pulseT = (world.totalTime * 6.5 + i * 0.37) % 1;
        const gx = beam.ptsX[0] + segDx * pulseT;
        const gy = beam.ptsY[0] + segDy * pulseT;
        ctx.globalAlpha = alpha * coreOpacityMult * 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(1.8, width * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Anamorphic 4-point optical diffraction cross-stars & Fresnel brass lens rings at origin & bounce vertices
    ctx.globalAlpha = alpha * (0.74 + 0.26 * opacity);
    const flareScale = 0.6 + 0.4 * opacity;
    for (let p = 0; p < beam.ptCount; p += 1) {
      const vx = beam.ptsX[p];
      const vy = beam.ptsY[p];
      const isOrigin = p === 0;
      const starR = ((isOrigin ? width * 1.15 : width * 1.55) + 4.0) * lifeFrac * flareScale;

      // Subtle brass Fresnel lens ring at origin & wall-reflection bank points
      ctx.strokeStyle = beam.overcharged ? '#6EE7B7' : '#F5B041';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(vx, vy, starR * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // 4-point optical cross-star flare (slightly elongated horizontally like an anamorphic searchlight)
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(vx + starR * 1.25, vy);
      ctx.lineTo(vx + starR * 0.22, vy - starR * 0.18);
      ctx.lineTo(vx, vy - starR * 0.92);
      ctx.lineTo(vx - starR * 0.22, vy - starR * 0.18);
      ctx.lineTo(vx - starR * 1.25, vy);
      ctx.lineTo(vx - starR * 0.22, vy + starR * 0.18);
      ctx.lineTo(vx, vy + starR * 0.92);
      ctx.lineTo(vx + starR * 0.22, vy + starR * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderSirenDrops(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    const s = world.sirenDrops[i];
    if (!s.active) continue;
    const strength = payloadDrawStrength(s.visualPower);
    const opacity = world.playerProjectileOpacity * strength;

    const progress = Math.max(0, Math.min(1, s.age / Math.max(0.05, s.delay)));
    const r = s.radius;
    const baseAlpha = Math.max(0.28 * strength, opacity * 0.68);

    ctx.save();
    ctx.translate(s.targetX, s.targetY);

    // Subtle under-layer brass targeting wash (strictly translucent so enemy bullets pop above)
    const wash = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    wash.addColorStop(
      0,
      s.overcharged
        ? `rgba(52, 211, 153, ${(0.2 * progress * opacity).toFixed(2)})`
        : `rgba(245, 158, 11, ${(0.22 * progress * opacity).toFixed(2)})`
    );
    wash.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 1930s Brass Optical Bombsight outer vernier ring + 8 rotating degree ticks
    const sightRot = world.totalTime * 1.15;
    ctx.strokeStyle = s.overcharged
      ? `rgba(110, 231, 183, ${baseAlpha.toFixed(2)})`
      : `rgba(245, 176, 65, ${baseAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.45;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, sightRot, sightRot + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    for (let t = 0; t < 8; t += 1) {
      const a = sightRot + (t / 8) * Math.PI * 2;
      const major = t % 2 === 0;
      ctx.moveTo(Math.cos(a) * (r - (major ? 6 : 3)), Math.sin(a) * (r - (major ? 6 : 3)));
      ctx.lineTo(Math.cos(a) * (r + (major ? 2.5 : 1)), Math.sin(a) * (r + (major ? 2.5 : 1)));
    }
    ctx.stroke();

    // Contracting timing ring + 4 snapping brass rangefinder brackets
    const lockR = Math.max(5.5, r * (1 - progress * 0.86));
    ctx.strokeStyle = `rgba(254, 240, 138, ${(baseAlpha * (0.68 + progress * 0.32)).toFixed(2)})`;
    ctx.lineWidth = 1.7 + progress * 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, lockR, 0, Math.PI * 2);
    ctx.stroke();

    // 4 inward-contracting optical bombsight corner brackets
    const brDist = Math.max(8, r * (0.76 - progress * 0.56));
    const brArm = Math.max(5, r * 0.14);
    ctx.strokeStyle = s.overcharged
      ? `rgba(167, 243, 208, ${(baseAlpha * 0.95).toFixed(2)})`
      : `rgba(253, 224, 71, ${(baseAlpha * 0.95).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 4; c += 1) {
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sy = c < 2 ? -1 : 1;
      const bx = sx * brDist;
      const by = sy * brDist;
      ctx.beginPath();
      ctx.moveTo(bx - sx * brArm, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by - sy * brArm);
      ctx.stroke();
    }

    // Center bullseye crosshair
    ctx.strokeStyle = `rgba(255, 251, 235, ${(baseAlpha * 0.8).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();

    // Falling whistling Dive-Siren brass artillery bomb descending from high altitude!
    const fallHeight = (1 - progress) * 265;
    const bombY = -fallHeight;
    const streakLen = 32 + progress * 28;
    const perspScale = 0.8 + progress * 0.28;
    ctx.globalAlpha = Math.max(0.46 * strength, opacity);

    // Dual slipstream contrail + faint outer shock cone
    ctx.strokeStyle = s.overcharged ? 'rgba(110, 231, 183, 0.42)' : 'rgba(253, 224, 71, 0.44)';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen);
    ctx.lineTo(0, bombY - 4);
    ctx.stroke();

    ctx.strokeStyle = s.overcharged ? '#6EE7B7' : '#FEF08A';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen * 0.85);
    ctx.lineTo(0, bombY - 3);
    ctx.stroke();

    // 3 staggered concentric expanding Doppler acoustic whistle rings trailing off the Jericho-horn fins!
    for (let w = 0; w < 3; w += 1) {
      const ringPulse = (world.totalTime * 9.5 + s.targetX * 0.05 + w * 0.333) % 1;
      ctx.strokeStyle = s.overcharged
        ? `rgba(167, 243, 208, ${(0.62 * (1 - ringPulse)).toFixed(2)})`
        : `rgba(254, 243, 199, ${(0.64 * (1 - ringPulse)).toFixed(2)})`;
      ctx.lineWidth = 1.35 * (1 - ringPulse * 0.45);
      ctx.beginPath();
      ctx.ellipse(
        0,
        bombY - 4 - ringPulse * 24,
        (5.2 + ringPulse * 9.5) * perspScale,
        (2.1 + ringPulse * 2.2) * perspScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Dark-inked riveted brass & crimson Dive-Siren bomb casing with perspective scale
    ctx.save();
    ctx.translate(0, bombY);
    ctx.scale(perspScale, perspScale);

    // Cruciform brass tail stabilizers with dark-ink outline
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#16121A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6.8, -13);
    ctx.lineTo(6.8, -13);
    ctx.lineTo(4.4, -4.5);
    ctx.lineTo(-4.4, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-5.8, -11.5);
    ctx.lineTo(5.8, -11.5);
    ctx.stroke();

    // Tapered machined-brass & gunmetal bomb casing with dark-ink silhouette
    ctx.fillStyle = '#3F2E1E';
    ctx.strokeStyle = '#16121A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 9.5);
    ctx.quadraticCurveTo(5.2, 4.0, 4.5, -5.8);
    ctx.lineTo(-4.5, -5.8);
    ctx.quadraticCurveTo(-5.2, 4.0, 0, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular brass cheek highlight
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-1.6, 0.5, 1.3, 5.2, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Crimson/emerald painted warhead stripe + glowing acoustic Jericho fuse tip
    ctx.fillStyle = s.overcharged ? '#34D399' : '#DC2626';
    ctx.fillRect(-3.8, -1.6, 7.6, 3.4);
    ctx.fillStyle = '#F5C563';
    ctx.fillRect(-3.8, -2.5, 7.6, 0.9);
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 6.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.56 * Math.max(0.45, opacity)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderParticles(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
    const r = pt.size * (0.4 + alpha * 0.6);

    if (pt.shape === 'dot') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (r >= 2.2) {
        ctx.globalAlpha = alpha * 0.72;
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pt.shape === 'smoke') {
      // Volumetric 3-lobe painted gouache smoke puff (replaces flat single circle)
      const smokeR = pt.size * (0.68 + (1 - alpha) * 1.18);
      const ca = Math.cos(pt.angle);
      const sa = Math.sin(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha * 0.34;
      ctx.beginPath();
      ctx.arc(pt.x + ca * smokeR * 0.34, pt.y + sa * smokeR * 0.34, smokeR * 0.82, 0, Math.PI * 2);
      ctx.arc(pt.x - ca * smokeR * 0.3, pt.y - sa * smokeR * 0.28, smokeR * 0.74, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.52;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, smokeR * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'spark') {
      const spd = Math.hypot(pt.vx, pt.vy);
      const nx = spd > 1 ? pt.vx / spd : Math.cos(pt.angle);
      const ny = spd > 1 ? pt.vy / spd : Math.sin(pt.angle);
      const len = Math.max(5.5, r * 3.4);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.4, r * 0.78);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - nx * len, pt.y - ny * len);
      ctx.stroke();

      // Incandescent white-gold hot leading filament
      ctx.globalAlpha = alpha * 0.88;
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = Math.max(0.75, r * 0.34);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - nx * (len * 0.56), pt.y - ny * (len * 0.56));
      ctx.stroke();
    } else if (pt.shape === 'feather') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.4, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'shard') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.lineTo(-r * 1.25, 0);
      ctx.lineTo(0, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'coin') {
      const flipW = Math.max(0.24, Math.abs(Math.cos(pt.angle)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * flipW, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(-r * flipW * 0.25, -r * 0.25, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'ice_crystal') {
      // Faceted spinning cyan-white ice crystal diamond with bright specular bevel
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(r * 1.55, 0);
      ctx.lineTo(0, r * 0.8);
      ctx.lineTo(-r * 1.35, 0);
      ctx.lineTo(0, -r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.moveTo(r * 1.4, 0);
      ctx.lineTo(0, -r * 0.65);
      ctx.lineTo(-r * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'acid_bubble') {
      // Translucent chartreuse caustic bubble with bright lime rim & white specular glint
      const br = pt.size * (0.62 + (1 - alpha) * 0.65);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = 'rgba(132, 204, 22, 0.38)';
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath();
      ctx.arc(-br * 0.32, -br * 0.32, Math.max(0.7, br * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'web') {
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, -r * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 1.35, -r * 0.3);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.55, r * 1.05);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

export function renderFloatingTexts(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  ctx.textAlign = 'center';
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
    if (!ft.active) continue;
    const alpha = Math.max(0, 1 - Math.pow(ft.age / ft.maxAge, 1.8));
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(13 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}
