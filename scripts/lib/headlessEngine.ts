/**
 * Headless Node/Vitest driver for WinghoundEngine (docs/VERIFICATION_RULES.md).
 * Stubs minimal browser globals (canvas, 2D ctx, document.createElement, window, rAF)
 * so the real WinghoundEngine can step deterministically in Node without a browser.
 */

import { compileBarrelPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine, WORLD_H, WORLD_W } from '../../src/game/engine';
import { compileFlatDefenseProfile } from '../../src/game/flight/defense';
import { createStarterBarrel } from '../../src/game/ordnance/draftPool';
import { createModuleItem } from '../../src/game/ordnance/moduleCatalog';
import {
  createSeededRng,
  generateRunMap,
  getActMap,
} from '../../src/game/runMap/mapGenerator';
import { buildCombatEncounter } from '../../src/game/runMap/nodeEncounters';
import type {
  AscensionLevel,
  BarrelState,
  CombatEncounterConfig,
  ModuleArchetypeId,
  RelicId,
  RunStats,
  StarterPlaneId,
} from '../../src/game/types';

function createNoopCtx(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const target: Record<string, unknown> = {
    canvas: { width: 1280, height: 720 },
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    setLineDash: noop,
    getLineDash: () => [],
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => null,
    measureText: (t: string) => ({ width: String(t).length * 7 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    putImageData: noop,
  };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop as string];
      return noop;
    },
    set(obj, prop, val) {
      obj[prop as string] = val;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

export function createHeadlessCanvas(w = 1280, h = 720): HTMLCanvasElement {
  const ctx = createNoopCtx();
  const canvas = {
    width: w,
    height: h,
    style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      right: w,
      bottom: h,
      width: w,
      height: h,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }),
    addEventListener: () => {},
    removeEventListener: () => {},
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
  };
  return canvas as unknown as HTMLCanvasElement;
}

type KeyListener = (e: KeyboardEvent) => void;
const windowListeners = new Map<string, Set<KeyListener>>();

/** Presses or releases a key through the engine's own window listeners. */
export function dispatchHeadlessKey(type: 'keydown' | 'keyup', code: string): void {
  const event = { code, repeat: false, preventDefault: () => {} } as unknown as KeyboardEvent;
  for (const listener of windowListeners.get(type) ?? []) listener(event);
}

export function installHeadlessBrowserGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  if (!g.Image) {
    g.Image = class MockImage {
      src = '';
      decoding = 'async';
      width = 64;
      height = 64;
      naturalWidth = 64;
      naturalHeight = 64;
      complete = false;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
    };
  }
  if (!g.window) {
    g.window = {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      addEventListener: (type: string, listener: KeyListener) => {
        const set = windowListeners.get(type) ?? new Set<KeyListener>();
        windowListeners.set(type, set.add(listener));
      },
      removeEventListener: (type: string, listener: KeyListener) => {
        windowListeners.get(type)?.delete(listener);
      },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
  }
  if (!g.document) {
    g.document = {
      createElement: (tag: string) => {
        if (tag === 'canvas') return createHeadlessCanvas(128, 128);
        return {
          style: {},
          addEventListener: () => {},
          removeEventListener: () => {},
        };
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  }
  if (!g.requestAnimationFrame) {
    g.requestAnimationFrame = () => 1;
  }
  if (!g.cancelAnimationFrame) {
    g.cancelAnimationFrame = () => {};
  }
  if (!g.performance) {
    g.performance = { now: () => Date.now() };
  }
}

export interface HeadlessTraceCase {
  id: string;
  act: 1 | 2 | 3;
  nodeType: 'skirmish' | 'elite' | 'sky_event' | 'boss';
  planeId: StarterPlaneId;
  ascension: AscensionLevel;
  barrelModules: ModuleArchetypeId[];
  relicIds: RelicId[];
  frames: number;
  seed: number;
  immortal?: boolean;
}

export interface HeadlessTraceResult {
  id: string;
  framesStepped: number;
  outcome: 'running' | 'clear' | 'death';
  kills: number;
  damageDealt: number;
  rootShotsFired: number;
  dashesUsed: number;
  remainingHull: number;
  enemiesRemaining: number;
  hadNaN: boolean;
}

export function buildStandardTraceCases(): HeadlessTraceCase[] {
  return [
    {
      id: 'act1-skirmish-terrier',
      act: 1,
      nodeType: 'skirmish',
      planeId: 'terrier',
      ascension: 0,
      barrelModules: ['rivet_bolt', 'twin_barrel', 'pierce_choke', 'hoarfrost_needle'],
      relicIds: ['lucky_aviator_scarf'],
      frames: 360,
      seed: 101,
      immortal: true,
    },
    {
      id: 'act2-elite-swift',
      act: 2,
      nodeType: 'elite',
      planeId: 'swift',
      ascension: 1,
      barrelModules: [
        'arc_spark',
        'deadeye_lens',
        'on_hit_trigger',
        'hoarfrost_needle',
        'rapid_breech',
        'flak_canister',
      ],
      relicIds: ['slipstream_coil', 'volatile_primer', 'aerobatic_reserve'],
      frames: 360,
      seed: 202,
      immortal: true,
    },
    {
      id: 'act3-boss-broadhead',
      act: 3,
      nodeType: 'boss',
      planeId: 'broadhead',
      ascension: 2,
      barrelModules: [
        'flak_canister',
        'heavy_brass',
        'tri_fan',
        'on_hit_trigger',
        'rail_slug',
        'incendiary_flare',
        'thermal_overpressure',
        'armor_shredder',
      ],
      relicIds: ['riveted_cowling', 'gilded_plating', 'afterburn_trail'],
      frames: 360,
      seed: 303,
      immortal: true,
    },
    {
      id: 'act1-sky-event-moth',
      act: 1,
      nodeType: 'sky_event',
      planeId: 'moth',
      ascension: 0,
      barrelModules: ['vitriol_ampoule', 'rapid_breech', 'alkahest_catalyst', 'blight_wasp'],
      relicIds: ['alchemical_condenser'],
      frames: 300,
      seed: 404,
      immortal: true,
    },
  ];
}

export function runHeadlessTraceCase(spec: HeadlessTraceCase): HeadlessTraceResult {
  installHeadlessBrowserGlobals();

  const origRandom = Math.random;
  Math.random = createSeededRng(spec.seed);

  let outcome: 'running' | 'clear' | 'death' = 'running';
  let finalStats: RunStats | null = null;

  try {
    const canvas = createHeadlessCanvas();
    const engine = new WinghoundEngine(canvas, {
      onHudUpdate: () => {},
      onVictoryReady: (stats) => {
        outcome = 'clear';
        finalStats = stats;
      },
      onGameOver: (stats) => {
        outcome = 'death';
        finalStats = stats;
      },
    });

    const barrel: BarrelState = {
      ...createStarterBarrel(spec.planeId),
      slotCount: Math.max(4, Math.min(8, spec.barrelModules.length)),
      slots: spec.barrelModules.map((id) => createModuleItem(id, false)),
    };
    const defense = compileFlatDefenseProfile(spec.planeId, spec.relicIds, [], [], 0);
    const castPlan = compileBarrelPlan(barrel, spec.relicIds, defense.spreadReductionMult);

    const runMap = generateRunMap(spec.seed);
    const actMap = getActMap(runMap, spec.act);
    const node =
      actMap.nodes.find((n) => n.type === spec.nodeType) ??
      actMap.nodes[0];
    const encounter: CombatEncounterConfig = buildCombatEncounter(
      actMap,
      node,
      spec.ascension
    );

    engine.setAutoAimEnabled(true);
    engine.setAutoFireEnabled(true);
    engine.startEncounter({
      encounter,
      planeId: spec.planeId,
      currentHull: defense.maxHull,
      castPlan,
      defenseProfile: defense,
      relicIds: spec.relicIds,
    });

    let hadNaN = false;
    let framesStepped = 0;

    for (let f = 0; f < spec.frames; f += 1) {
      if (outcome !== 'running') break;

      // Gentle figure-8 weaving + periodic Barrel-Roll every 90 frames
      const t = f / 60;
      const p = engine.world.player;
      p.x = Math.max(
        90,
        Math.min(WORLD_W - 90, WORLD_W * 0.5 + Math.cos(t * 1.4) * 240)
      );
      p.y = Math.max(
        100,
        Math.min(WORLD_H - 90, WORLD_H * 0.68 + Math.sin(t * 2.1) * 110)
      );
      if (f > 0 && f % 90 === 0) {
        engine.triggerDash();
      }
      if (spec.immortal) {
        p.hp = Math.max(p.hp, defense.maxHull * 0.5);
      }

      engine.step(1 / 60);
      framesStepped += 1;

      if (
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isFinite(p.hp)
      ) {
        hadNaN = true;
      }
      for (const e of engine.world.enemies) {
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.hp)) {
          hadNaN = true;
        }
      }
    }

    const w = engine.world;
    const result: HeadlessTraceResult = {
      id: spec.id,
      framesStepped,
      outcome,
      kills: finalStats ? (finalStats as RunStats).kills : w.kills,
      damageDealt: Math.round(
        finalStats ? (finalStats as RunStats).damageDealt : w.stageDamageDealt
      ),
      rootShotsFired: w.volleyCount,
      dashesUsed: w.dashesUsed,
      remainingHull: Math.ceil(w.player.hp),
      enemiesRemaining: w.enemies.length,
      hadNaN,
    };

    engine.destroy();
    return result;
  } finally {
    Math.random = origRandom;
  }
}
