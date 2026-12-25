import { describe, expect, it } from 'vitest';
import { generateRunMap } from '../../game/runMap/mapGenerator';
import { chartTopSpeed, stepChartFlight, stopUnderPlane, type ChartFlight } from '../chartFlight';
import { nextCylinderAngle } from '../cylinder';
import { pickInDirection } from '../menuNavigation';
import { layoutSkyChart, NODE_TAG_HEIGHT, pointOnRoute } from '../skyChartLayout';

const SCREENS = [
  { name: 'desktop', width: 1240, height: 620 },
  { name: 'phone landscape', width: 780, height: 245 },
  { name: 'phone portrait', width: 370, height: 520 },
  { name: 'tablet', width: 760, height: 700 },
];

describe('layoutSkyChart', () => {
  it.each(SCREENS)('keeps every stop on screen, tappable and apart on $name', ({ width, height }) => {
    for (let i = 0; i < 20; i += 1) {
      for (const act of generateRunMap(1000 + i).acts) {
        const l = layoutSkyChart(act.nodes, act.rows, width, height);
        expect(l.tokenSize).toBeGreaterThanOrEqual(44);
        const pts = act.nodes.map((n) => ({ n, p: l.positions.get(n.id)! }));
        for (const { p } of pts) {
          expect(p.x).toBeGreaterThanOrEqual(l.tokenSize / 2);
          expect(p.x).toBeLessThanOrEqual(width - l.tokenSize / 2);
          expect(p.y).toBeGreaterThanOrEqual(l.tokenSize / 2 - 1);
          expect(p.y).toBeLessThanOrEqual(height - l.tokenSize / 2 - NODE_TAG_HEIGHT + 1);
        }
        for (const a of pts) {
          for (const b of pts) {
            if (a.n.id >= b.n.id) continue;
            const gap = Math.max(Math.abs(a.p.x - b.p.x), Math.abs(a.p.y - b.p.y));
            expect(gap).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });
});

describe('pickInDirection', () => {
  const box = (left: number, top: number) => ({ left, top, width: 40, height: 40 });

  it('prefers the control straight ahead over a nearer one off to the side', () => {
    expect(pickInDirection(box(0, 0), [box(60, 90), box(120, 0)], 'right')).toBe(1);
  });

  it('returns -1 when nothing lies that way', () => {
    expect(pickInDirection(box(0, 0), [box(100, 0)], 'left')).toBe(-1);
  });
});

describe('nextCylinderAngle', () => {
  it('always turns the same way, even when the chain wraps to chamber 1', () => {
    let angle = 0;
    for (const slot of [1, 2, 3, 0, 1]) {
      const next = nextCylinderAngle(angle, slot, 4);
      expect(next).toBeLessThan(angle);
      expect(angle - next).toBeLessThanOrEqual(360);
      expect((((next + slot * 90) % 360) + 360) % 360).toBeCloseTo(0);
      angle = next;
    }
  });

  it('stays put while the same chamber is loaded', () => {
    expect(nextCylinderAngle(-120, 2, 6)).toBe(-120);
  });
});

describe('sky chart flight', () => {
  const bounds = { width: 1240, height: 580, margin: 30 };
  const speed = chartTopSpeed(bounds.width, bounds.height);
  const fly = (start: Partial<ChartFlight>, steer: { x: number; y: number }, seconds: number) => {
    let plane: ChartFlight = { x: 30, y: 290, vx: 0, vy: 0, heading: 0, ...start };
    for (let t = 0; t < seconds; t += 1 / 60) plane = stepChartFlight(plane, steer, 1 / 60, speed, bounds);
    return plane;
  };

  it('takes about a second of steering between stops and about four across the chart', () => {
    expect(fly({}, { x: 1, y: 0 }, 0.5).x).toBeLessThan(180);
    expect(fly({}, { x: 1, y: 0 }, 1).x).toBeGreaterThan(256);
    expect(fly({}, { x: 1, y: 0 }, 4.5).x).toBe(bounds.width - bounds.margin);
  });

  it('keeps the plane on the chart, turns its nose and coasts to a stop', () => {
    const corner = fly({}, { x: -0.7, y: -0.7 }, 3);
    expect([corner.x, corner.y]).toEqual([bounds.margin, bounds.margin]);
    expect(corner.heading).toBeCloseTo(-Math.PI / 4);
    const coasting = fly({ x: 600, vx: speed }, { x: 0, y: 0 }, 1);
    expect(Math.abs(coasting.vx)).toBeLessThan(1);
    expect(coasting.x - 600).toBeLessThan(90);
  });

  it('lands on the nearest open stop only while the plane is over it', () => {
    const stops = [
      { id: 'a', at: { x: 100, y: 100 }, radius: 40 },
      { id: 'b', at: { x: 150, y: 100 }, radius: 40 },
    ];
    expect(stopUnderPlane({ x: 130, y: 100 }, stops)).toBe('b');
    expect(stopUnderPlane({ x: 100, y: 150 }, stops)).toBeNull();
  });

  it('flies the drawn route from end to end on autopilot', () => {
    const from = { x: 40, y: 300 };
    const to = { x: 300, y: 90 };
    expect(pointOnRoute(from, to, 0)).toMatchObject(from);
    expect(pointOnRoute(from, to, 1)).toMatchObject(to);
  });
});
