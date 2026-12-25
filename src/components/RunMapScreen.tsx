import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import warRoomChartBg from '../assets/images/ui_bg_warroom_chart_1798115715862.jpg';
import { soundEngine } from '../game/audio';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getActMap, getUnfinishedNode } from '../game/runMap/mapGenerator';
import type {
  CastPlan,
  FlatDefenseProfile,
  RunNodeType,
  RunState,
} from '../game/types';
import { useChromaCutoutUrl } from '../hooks/useChromaCutout';
import { useElementSize } from '../hooks/useElementSize';
import { prefersReducedMotion } from '../ui/motion';
import { layoutSkyChart, routePath } from '../ui/skyChartLayout';
import { MapToken, type MapTokenState } from './MapTokens';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { FlightStripBar, PLANE_SPRITE_BY_PLANE } from './TactileChrome';

interface RunMapScreenProps {
  run: RunState;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  reachableNodeIds: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onOpenSettings: () => void;
  onAbandonRun: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
}

const NODE_COPY: Record<RunNodeType, { name: string; reward: string }> = {
  skirmish: { name: 'Skirmish', reward: 'Module + Scrip' },
  elite: { name: 'Ace Elite', reward: 'Relic + Module' },
  sky_event: { name: 'Sky Event', reward: 'Module + Tune-Up' },
  bazaar: { name: 'Bazaar', reward: 'Spend Scrip' },
  hangar: { name: 'Hangar', reward: 'Repair or upgrade' },
  boss: { name: 'Act Boss', reward: '+2 Chambers' },
};

/** Must match the `map-plane-fly` animation length in index.css. */
const FLIGHT_MS = 950;

export function RunMapScreen({
  run,
  castPlan,
  defenseProfile,
  chainReadout,
  reachableNodeIds,
  onSelectNode,
  onOpenSettings,
  onAbandonRun,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
}: RunMapScreenProps) {
  const actMap = getActMap(run.map, run.act);
  const [chartRef, size] = useElementSize<HTMLDivElement>();
  const planeUrl = useChromaCutoutUrl(PLANE_SPRITE_BY_PLANE[run.planeId]);
  const [flightTo, setFlightTo] = useState<string | null>(null);

  const layout = useMemo(
    () => (size ? layoutSkyChart(actMap.nodes, actMap.rows, size.width, size.height) : null),
    [actMap, size]
  );

  // The flight timer outlives re-renders, so it always calls the newest handler.
  const selectRef = useRef(onSelectNode);
  selectRef.current = onSelectNode;
  const timerRef = useRef<number | null>(null);
  const arrive = useCallback((nodeId: string) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setFlightTo(null);
    selectRef.current(nodeId);
  }, []);
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  // Any key or click during the flight lands the plane early.
  useEffect(() => {
    if (!flightTo) return;
    const skip = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // A held Enter that launched the flight must not also cancel it.
      if (!e.repeat) arrive(flightTo);
    };
    window.addEventListener('keydown', skip, true);
    return () => window.removeEventListener('keydown', skip, true);
  }, [flightTo, arrive]);

  const flyTo = (nodeId: string) => {
    if (flightTo) return;
    soundEngine.unlock();
    if (prefersReducedMotion()) {
      arrive(nodeId);
      return;
    }
    soundEngine.playBarrelRoll();
    setFlightTo(nodeId);
    timerRef.current = window.setTimeout(() => arrive(nodeId), FLIGHT_MS);
  };

  // After quitting mid-fight the plane waits at the stop before it and flies in again.
  const unfinished = getUnfinishedNode(actMap, run.currentNodeId);
  const parkedAt = unfinished
    ? (actMap.nodes.find((n) => n.visited && n.nextIds.includes(unfinished.id))?.id ?? null)
    : run.currentNodeId;
  const origin = layout
    ? ((parkedAt && layout.positions.get(parkedAt)) || layout.launchPoint)
    : null;
  const target = flightTo && layout ? layout.positions.get(flightTo) : null;
  const planeSize = layout ? Math.round(layout.tokenSize * 0.72) : 0;
  const pickOrder = actMap.nodes.filter((n) => reachableNodeIds.has(n.id)).map((n) => n.id);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#22140B] text-[#FAF2E2] select-none overflow-hidden">
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={warRoomChartBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(255, 245, 220, 0.04) 45%, rgba(20, 11, 5, 0.45) 100%)',
          }}
        />
        <div className="map-cloud map-cloud-a" />
        <div className="map-cloud map-cloud-b" />
      </div>

      <FlightStripBar
        run={run}
        defenseProfile={defenseProfile}
        onOpenSettings={onOpenSettings}
        onAbandonRun={onAbandonRun}
      />

      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center px-2.5 sm:px-8 pt-1 pb-1.5 short:py-0">
        <div className="shrink-0 text-center short:hidden">
          <h1 className="font-display text-lg sm:text-2xl font-bold text-[#3A2210] leading-tight">
            {actMap.title}
          </h1>
          <p className="font-display italic text-xs sm:text-sm text-[#5E3D1C]">
            {unfinished
              ? 'Finish this fight to fly on'
              : run.currentNodeId
                ? 'Where to next?'
                : 'Pick your first fight'}
          </p>
        </div>

        <div
          ref={chartRef}
          role="group"
          aria-label={`${actMap.title} sky chart`}
          className="relative w-full max-w-[1240px] flex-1 min-h-0"
          onClickCapture={(e) => {
            if (!flightTo) return;
            e.stopPropagation();
            arrive(flightTo);
          }}
        >
          {layout && size && origin && (
            <>
              <svg
                aria-hidden="true"
                width={size.width}
                height={size.height}
                className="absolute inset-0 pointer-events-none overflow-visible"
              >
                {!parkedAt &&
                  pickOrder.map((id) => (
                    <path
                      key={`launch-${id}`}
                      d={routePath(layout.launchPoint, layout.positions.get(id)!)}
                      className="map-route map-route-open"
                    />
                  ))}
                {actMap.nodes.map((node) =>
                  node.nextIds.map((nextId) => {
                    const from = layout.positions.get(node.id);
                    const to = layout.positions.get(nextId);
                    const next = actMap.nodes.find((n) => n.id === nextId);
                    if (!from || !to || !next) return null;
                    const flown = node.visited && next.visited && next.id !== unfinished?.id;
                    const open = node.id === parkedAt && reachableNodeIds.has(nextId);
                    return (
                      <path
                        key={`${node.id}-${nextId}`}
                        d={routePath(from, to)}
                        className={`map-route ${
                          flown ? 'map-route-flown' : open ? 'map-route-open' : ''
                        }`}
                      />
                    );
                  })
                )}
              </svg>

              {actMap.nodes.map((node) => {
                const pos = layout.positions.get(node.id)!;
                const reachable = reachableNodeIds.has(node.id);
                const isBoss = node.type === 'boss';
                const px = isBoss ? layout.bossSize : layout.tokenSize;
                const state: MapTokenState = reachable
                  ? 'live'
                  : node.visited
                    ? 'cleared'
                    : 'sketch';
                const copy = NODE_COPY[node.type];
                const name = isBoss ? actMap.bossName : copy.name;
                const hotkey = pickOrder.indexOf(node.id) + 1;
                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!reachable}
                    data-sfx="none"
                    data-hotkey={reachable ? hotkey : undefined}
                    onClick={() => flyTo(node.id)}
                    aria-label={`${name}. ${
                      reachable ? copy.reward : node.visited ? 'Cleared' : 'Not reachable yet'
                    }`}
                    className={`map-node group absolute -translate-x-1/2 -translate-y-1/2 ${
                      reachable ? 'cursor-pointer z-10' : 'cursor-default'
                    } ${flightTo === node.id ? 'map-node-target' : ''}`}
                    style={{ left: pos.x, top: pos.y, width: px, height: px }}
                  >
                    <MapToken type={node.type} state={state} bossKind={actMap.bossKind} />
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 top-full whitespace-nowrap text-center leading-tight font-display ${
                        reachable ? 'map-tag' : 'text-[#4A2F16]'
                      } ${node.visited && !reachable ? 'opacity-60' : ''}`}
                    >
                      <span className="block text-xs sm:text-[13px] font-bold">
                        {reachable && pickOrder.length > 1 && (
                          <span className="hidden pointer-fine:inline-block wh-keycap mr-1">
                            {hotkey}
                          </span>
                        )}
                        {name}
                      </span>
                      {reachable && (
                        <span className="block text-[10.5px] font-sans font-semibold text-[#6B3A12]">
                          {copy.reward}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}

              {planeUrl && (
                <div
                  key={flightTo ?? 'parked'}
                  aria-hidden="true"
                  className={`absolute z-20 pointer-events-none ${
                    target ? 'map-plane-fly left-0 top-0' : 'map-bob'
                  }`}
                  style={
                    target
                      ? {
                          width: planeSize,
                          height: planeSize,
                          offsetPath: `path("${routePath(origin, target)}")`,
                        }
                      : {
                          width: planeSize,
                          height: planeSize,
                          left: origin.x - planeSize / 2,
                          top: origin.y - planeSize / 2,
                        }
                  }
                >
                  <img
                    src={planeUrl}
                    alt=""
                    className={`w-full h-full object-contain map-lift ${
                      layout.heading === 'east' && !target ? 'rotate-90' : ''
                    }`}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <PinnedBarrelDock
        barrel={run.barrel}
        castPlan={castPlan}
        chainReadout={chainReadout}
        onSwapSlots={onSwapSlots}
        onMoveSlotToReserve={onMoveSlotToReserve}
        onSwapSlotWithReserve={onSwapSlotWithReserve}
        onDiscardReserve={onDiscardReserve}
        onDiscardSlot={onDiscardSlot}
      />
    </div>
  );
}
