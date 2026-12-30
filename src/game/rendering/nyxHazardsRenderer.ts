import { getEclipseEnd } from '../engine/nyxHazards';
import type { EngineWorldState } from '../engineState';

const FAR = 1700;

/** Cool and dark inside the band, warm light outside. Every flare is counted down on the moon's rim. */
export function renderMoonEclipses(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (const h of world.moonEclipses) {
    const rise = Math.min(1, h.age / h.riseSec);
    const since = h.age - h.riseSec;
    const inFlare = since >= 0 ? since % h.flareGapSec : -1;
    const burning = inFlare >= 0 && inFlare <= h.burnSec && h.age < getEclipseEnd(h);
    // 0 right after a flare, 1 as the next one starts.
    const charge = since < 0 ? rise : inFlare / h.flareGapSec;
    const hw = h.halfWidth;

    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    // The lit sky: all of it but the band.
    ctx.fillStyle = burning
      ? 'rgba(251, 191, 100, 0.40)'
      : `rgba(251, 146, 60, ${(0.03 + charge * charge * 0.11).toFixed(3)})`;
    ctx.beginPath();
    ctx.rect(-FAR, -FAR, FAR * 2, FAR * 2);
    ctx.rect(0, -hw, FAR, hw * 2);
    ctx.fill('evenodd');

    // The shade.
    ctx.fillStyle = `rgba(8, 12, 40, ${(0.2 + rise * 0.38).toFixed(3)})`;
    ctx.fillRect(0, -hw, FAR, hw * 2);
    ctx.strokeStyle = `rgba(165, 180, 252, ${(0.35 + rise * 0.6).toFixed(3)})`;
    ctx.lineWidth = burning ? 4.5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -hw);
    ctx.lineTo(FAR, -hw);
    ctx.moveTo(0, hw);
    ctx.lineTo(FAR, hw);
    ctx.stroke();

    // Arrows along both edges point into the shade, so it reads as shelter without its colour.
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 150; x < FAR; x += 130) {
      for (const side of [-1, 1]) {
        const tip = side * (hw - 20);
        ctx.moveTo(x - 9, tip + side * 10);
        ctx.lineTo(x, tip);
        ctx.lineTo(x + 9, tip + side * 10);
      }
    }
    ctx.stroke();

    // The black moon, rising out of the cat.
    const mx = 34 + rise * 62;
    const r = 14 + rise * 22;
    ctx.fillStyle = '#05060F';
    ctx.beginPath();
    ctx.arc(mx, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = burning ? '#FFF7D6' : '#FBBF24';
    ctx.lineWidth = burning ? 7 : 4.5;
    ctx.beginPath();
    ctx.arc(mx, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (burning ? 1 : charge));
    ctx.stroke();
    ctx.restore();
  }
}

/** A hair-thin cut while he dashes; it widens and brightens to its full reach, then opens. */
export function renderFencingCuts(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (const h of world.fencingCuts) {
    const length = Math.hypot(h.x2 - h.x1, h.y2 - h.y1);
    if (length < 2) continue;
    const hold = h.dashLeft > 0 ? 0 : Math.min(1, h.age / h.holdSec);
    const open = h.age >= h.holdSec;

    ctx.save();
    ctx.translate(h.x1, h.y1);
    ctx.rotate(Math.atan2(h.y2 - h.y1, h.x2 - h.x1));
    ctx.lineCap = 'round';
    if (open) {
      const fade = 1 - Math.min(1, (h.age - h.holdSec) / h.burstSec) * 0.4;
      ctx.lineWidth = h.halfWidth * 2;
      ctx.strokeStyle = `rgba(139, 92, 246, ${(0.75 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
      ctx.lineWidth = h.halfWidth;
      ctx.strokeStyle = `rgba(255, 251, 235, ${(0.92 * fade).toFixed(3)})`;
      ctx.stroke();
    } else {
      if (h.dashLeft <= 0) {
        // The full reach, from the moment the cut is finished.
        const reach = h.halfWidth;
        ctx.fillStyle = `rgba(139, 92, 246, ${(0.12 + hold * 0.26).toFixed(3)})`;
        ctx.strokeStyle = `rgba(221, 214, 254, ${(0.4 + hold * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.roundRect(-reach, -reach, length + reach * 2, reach * 2, reach);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.6 + hold * 0.4).toFixed(3)})`;
      ctx.lineWidth = 2 + hold * 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}
