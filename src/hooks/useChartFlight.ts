import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { soundEngine } from '../game/audio';
import {
  chartTopSpeed,
  LANDING_HOLD_SEC,
  stepChartFlight,
  stopUnderPlane,
  type ChartFlight,
} from '../ui/chartFlight';
import { prefersReducedMotion } from '../ui/motion';
import { pointOnRoute, type ChartPoint, type SkyChartLayout } from '../ui/skyChartLayout';

const STEER_KEYS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const AUTOPILOT_SEC = 1.6;
/** The plane sits over a clicked stop this long before the screen changes. */
const AUTOPILOT_SETTLE_SEC = 0.5;
const STICK_RADIUS = 38;
const STICK_LEASH_RADIUS = 110;
const KNOB_VISUAL_TRAVEL = 22;
/** A finger that moved less than this was a tap, not a steer. */
const TAP_SLOP = 10;
const TRAIL_POINTS = 26;

interface ChartFlightParams {
  layout: SkyChartLayout | null;
  size: { width: number; height: number } | null;
  /** Where the plane waits: the last stop, or the launch point. */
  origin: ChartPoint | null;
  /** Stops that can be entered right now. */
  openStops: readonly { id: string; radius: number }[];
  planeSize: number;
  /** False while a menu or another screen covers the chart. */
  active: boolean;
  onArrive: (nodeId: string) => void;
}

/**
 * Lets the player fly the plane around the Sky Chart with WASD, arrows or a thumb.
 * Staying over an open stop lands there; clicking a stop flies the route by autopilot.
 * Positions are written straight to the DOM so a flight never re-renders the chart.
 */
export function useChartFlight(params: ChartFlightParams) {
  const { layout, size, origin, active } = params;
  const latest = useRef(params);
  useLayoutEffect(() => {
    latest.current = params;
  });

  const planeRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const skyRef = useRef<HTMLImageElement>(null);

  const flight = useRef<ChartFlight | null>(null);
  const trail = useRef<ChartPoint[]>([]);
  const keys = useRef(new Set<string>());
  const stick = useRef<{
    pointerId: number;
    from: ChartPoint;
    vec: ChartPoint;
    dragged: boolean;
  } | null>(null);
  const swallowClick = useRef(false);
  const auto = useRef<{ to: string; from: ChartPoint; t: number } | null>(null);
  const landing = useRef<{ id: string; held: number } | null>(null);

  const [landingOn, setLandingOn] = useState<string | null>(null);
  const [autoTo, setAutoTo] = useState<string | null>(null);
  const [hasSteered, setHasSteered] = useState(false);

  const endAuto = useCallback(() => {
    auto.current = null;
    setAutoTo(null);
  }, []);

  const releaseStick = useCallback(() => {
    stick.current = null;
    if (stickRef.current) stickRef.current.style.opacity = '0';
  }, []);

  const arrive = useCallback(
    (nodeId: string) => {
      endAuto();
      landing.current = null;
      setLandingOn(null);
      keys.current.clear();
      releaseStick();
      latest.current.onArrive(nodeId);
    },
    [endAuto, releaseStick]
  );

  // Park at the new origin whenever the run moves on or the chart is measured again.
  const originX = origin?.x;
  const originY = origin?.y;
  const heading = layout?.heading;
  useLayoutEffect(() => {
    if (originX === undefined || originY === undefined) return;
    flight.current = {
      x: originX,
      y: originY,
      vx: 0,
      vy: 0,
      heading: heading === 'east' ? Math.PI / 2 : 0,
    };
    trail.current = [];
    landing.current = null;
    setLandingOn(null);
    endAuto();
  }, [originX, originY, heading, endAuto]);

  const flyTo = useCallback(
    (nodeId: string) => {
      if (auto.current || !flight.current) return;
      soundEngine.unlock();
      if (prefersReducedMotion()) {
        arrive(nodeId);
        return;
      }
      soundEngine.playBarrelRoll();
      auto.current = { to: nodeId, from: { x: flight.current.x, y: flight.current.y }, t: 0 };
      setAutoTo(nodeId);
    },
    [arrive]
  );

  useEffect(() => {
    if (!active) return;
    const held = keys.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (STEER_KEYS[e.code]) {
        // Arrows still walk the barrel rack and header once one of their buttons has focus.
        const focused = document.activeElement;
        const focusElsewhere =
          focused instanceof HTMLElement &&
          focused !== document.body &&
          !focused.classList.contains('map-node');
        if (e.code.startsWith('Arrow') && focusElsewhere) return;
        e.preventDefault();
        e.stopPropagation();
        held.add(e.code);
        return;
      }
      if (auto.current && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        arrive(auto.current.to);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => held.delete(e.code);
    const letGo = () => {
      held.clear();
      releaseStick();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', letGo);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', letGo);
      letGo();
    };
  }, [active, arrive, releaseStick]);

  const ready = layout !== null && size !== null && originX !== undefined;
  useEffect(() => {
    if (!active || !ready) return;
    const calm = prefersReducedMotion();
    let raf = 0;
    let last = performance.now();

    const readSteer = (): ChartPoint => {
      let x = 0;
      let y = 0;
      for (const code of keys.current) {
        x += STEER_KEYS[code][0];
        y += STEER_KEYS[code][1];
      }
      x = Math.sign(x);
      y = Math.sign(y);
      const len = Math.hypot(x, y);
      if (len > 0) return { x: x / len, y: y / len };
      return stick.current?.dragged ? stick.current.vec : { x: 0, y: 0 };
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min(0.25, (now - last) / 1000);
      // Hand flying takes small steps; the autopilot keeps its length on slow devices.
      const dt = Math.min(0.05, elapsed);
      last = now;
      const { layout: chart, size: area, openStops, planeSize } = latest.current;
      let plane = flight.current;
      if (!chart || !area || !plane) return;

      const steer = readSteer();
      const steering = steer.x !== 0 || steer.y !== 0;
      if (steering) {
        // Taking the stick cancels the autopilot and carries on from here.
        if (auto.current) endAuto();
        setHasSteered(true);
      }

      let lift = 0;
      if (auto.current) {
        const run = auto.current;
        const to = chart.positions.get(run.to);
        if (!to) {
          endAuto();
          return;
        }
        run.t += elapsed / AUTOPILOT_SEC;
        const t = Math.min(1, run.t);
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        plane = { ...pointOnRoute(run.from, to, eased), vx: 0, vy: 0 };
        flight.current = plane;
        lift = Math.sin(Math.PI * t);
        if (run.t >= 1 + AUTOPILOT_SETTLE_SEC / AUTOPILOT_SEC) {
          arrive(run.to);
          return;
        }
      } else {
        plane = stepChartFlight(plane, steer, dt, chartTopSpeed(area.width, area.height), {
          width: area.width,
          height: area.height,
          margin: planeSize * 0.4,
        });
        const over = stopUnderPlane(
          plane,
          openStops.map((s) => ({ ...s, at: chart.positions.get(s.id)! }))
        );
        if (over !== (landing.current?.id ?? null)) {
          landing.current = over ? { id: over, held: 0 } : null;
          setLandingOn(over);
          if (over) soundEngine.playUiTick();
        }
        if (over && landing.current) {
          if (!steering) {
            // Settle onto the stop once the player lets go.
            const at = chart.positions.get(over)!;
            const pull = 1 - Math.exp(-dt / 0.14);
            plane = { ...plane, x: plane.x + (at.x - plane.x) * pull, y: plane.y + (at.y - plane.y) * pull };
          }
          landing.current.held += dt;
          const done = Math.min(1, landing.current.held / LANDING_HOLD_SEC);
          ringRef.current?.setAttribute('stroke-dashoffset', String(1 - done));
          if (done >= 1) {
            flight.current = plane;
            soundEngine.unlock();
            arrive(over);
            return;
          }
        }
        flight.current = plane;
        lift = Math.min(1, Math.hypot(plane.vx, plane.vy) / 220) * 0.6;
      }

      const bob = calm || lift > 0.1 ? 0 : Math.sin(now / 540) * 2.5;
      if (planeRef.current) {
        planeRef.current.style.transform = `translate(${(plane.x - planeSize / 2).toFixed(1)}px, ${(
          plane.y - planeSize / 2 + bob
        ).toFixed(1)}px) rotate(${plane.heading.toFixed(3)}rad) scale(${(1 + lift * 0.28).toFixed(3)})`;
        planeRef.current.style.opacity = '1';
      }

      const points = trail.current;
      const tip = points[points.length - 1];
      if (!calm && (!tip || Math.hypot(tip.x - plane.x, tip.y - plane.y) > 7)) {
        points.push({ x: plane.x, y: plane.y });
      } else if (lift < 0.05 && points.length > 0) {
        points.shift();
      }
      if (points.length > TRAIL_POINTS) points.shift();
      trailRef.current?.setAttribute(
        'd',
        points.length > 1 ? `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}` : ''
      );

      if (skyRef.current && !calm) {
        const px = (plane.x / area.width - 0.5) * -22;
        const py = (plane.y / area.height - 0.5) * -14;
        skyRef.current.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(1.05)`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, ready, arrive, endAuto]);

  const chartHandlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      swallowClick.current = false;
      if (e.pointerType === 'mouse' || stick.current || auto.current) return;
      stick.current = {
        pointerId: e.pointerId,
        from: { x: e.clientX, y: e.clientY },
        vec: { x: 0, y: 0 },
        dragged: false,
      };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = stick.current;
      if (!s || s.pointerId !== e.pointerId) return;
      let dx = e.clientX - s.from.x;
      let dy = e.clientY - s.from.y;
      let dist = Math.hypot(dx, dy);
      if (!s.dragged && dist < TAP_SLOP) return;
      if (!s.dragged) {
        s.dragged = true;
        swallowClick.current = true;
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore synthetic pointer events.
        }
      }
      if (dist > STICK_LEASH_RADIUS) {
        const pull = (dist - STICK_LEASH_RADIUS) / dist;
        s.from = { x: s.from.x + dx * pull, y: s.from.y + dy * pull };
        dx = e.clientX - s.from.x;
        dy = e.clientY - s.from.y;
        dist = Math.hypot(dx, dy);
      }
      const scale = 1 / Math.max(STICK_RADIUS, dist);
      s.vec = { x: dx * scale, y: dy * scale };
      if (stickRef.current && knobRef.current) {
        const box = e.currentTarget.getBoundingClientRect();
        stickRef.current.style.opacity = '1';
        stickRef.current.style.transform = `translate(${s.from.x - box.left}px, ${s.from.y - box.top}px)`;
        knobRef.current.style.transform = `translate(${s.vec.x * KNOB_VISUAL_TRAVEL}px, ${s.vec.y * KNOB_VISUAL_TRAVEL}px)`;
      }
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore synthetic events.
      }
      if (stick.current?.pointerId === e.pointerId) releaseStick();
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore synthetic events.
      }
      if (stick.current?.pointerId === e.pointerId) releaseStick();
    },
    onClickCapture: (e: { stopPropagation: () => void }) => {
      if (swallowClick.current) {
        // The end of a steering drag is not a tap on whatever is under the thumb.
        swallowClick.current = false;
        e.stopPropagation();
      } else if (auto.current) {
        e.stopPropagation();
        arrive(auto.current.to);
      }
    },
  };

  return {
    planeRef,
    trailRef,
    ringRef,
    stickRef,
    knobRef,
    skyRef,
    chartHandlers,
    flyTo,
    landingOn,
    autoTo,
    hasSteered,
  };
}
