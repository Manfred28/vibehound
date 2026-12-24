import type { RunMapNode } from '../game/types';

export interface ChartPoint {
  x: number;
  y: number;
}

export interface SkyChartLayout {
  /** `east`: rows run left to right (landscape). `north`: rows run bottom to top (portrait). */
  heading: 'east' | 'north';
  /** Edge of a normal node token, in CSS pixels. Never below the 44px touch minimum. */
  tokenSize: number;
  bossSize: number;
  /** Where the plane waits before the first sortie of an Act. */
  launchPoint: ChartPoint;
  positions: Map<string, ChartPoint>;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Height of the name + reward tag drawn under a token. */
export const NODE_TAG_HEIGHT = 32;

/**
 * Lays the Act's nodes out in real pixels for the measured chart area. Working in pixels
 * (not a scaled viewBox) keeps tokens tappable however short the screen gets.
 */
export function layoutSkyChart(
  nodes: readonly RunMapNode[],
  rows: number,
  width: number,
  height: number
): SkyChartLayout {
  const heading = width > height * 1.2 ? 'east' : 'north';
  const lanes = 3;
  const steps = Math.max(1, rows - 1);

  const alongLen = heading === 'east' ? width : height;
  const crossLen = heading === 'east' ? height : width;

  const fitCross = crossLen / lanes - (heading === 'east' ? NODE_TAG_HEIGHT + 4 : 12);
  const fitAlong = alongLen / (rows + 0.6) - (heading === 'east' ? 14 : NODE_TAG_HEIGHT + 4);
  const tokenSize = Math.round(clamp(Math.min(fitCross, fitAlong), 44, 92));
  const bossSize = Math.round(clamp(tokenSize * 1.65, 72, 150));

  const startPad = heading === 'east' ? tokenSize * 1.35 : tokenSize * 0.5 + NODE_TAG_HEIGHT;
  const endPad = bossSize * 0.5 + (heading === 'east' ? 18 : 4);
  const span = Math.max(1, alongLen - startPad - endPad);

  const place = (rowFrac: number, crossNorm: number): ChartPoint => {
    const along = startPad + rowFrac * span;
    if (heading === 'east') {
      const half = tokenSize * 0.5;
      return {
        x: along,
        y: clamp(crossNorm * height - NODE_TAG_HEIGHT * 0.5, half, height - half - NODE_TAG_HEIGHT),
      };
    }
    const half = Math.max(tokenSize * 0.5, 46);
    return { x: clamp(crossNorm * width, half, width - half), y: height - along };
  };

  const positions = new Map<string, ChartPoint>();
  for (const node of nodes) positions.set(node.id, place(node.row / steps, node.xNorm));

  return {
    heading,
    tokenSize,
    bossSize,
    launchPoint:
      heading === 'east'
        ? { x: tokenSize * 0.32, y: height * 0.5 }
        : { x: width * 0.5, y: height - 10 },
    positions,
  };
}

/** Gently bowed route between two stops, shared by the inked line and the flying plane. */
export function routePath(from: ChartPoint, to: ChartPoint): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cx = (from.x + to.x) / 2 - dy * 0.1;
  const cy = (from.y + to.y) / 2 + dx * 0.1;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M ${r(from.x)} ${r(from.y)} Q ${r(cx)} ${r(cy)} ${r(to.x)} ${r(to.y)}`;
}
