import { useMemo } from 'react';
import twilightSkyUrl from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import cavernsSkyUrl from '../assets/images/bg_act2_caverns_1797346953255.jpg';
import moltenSkyUrl from '../assets/images/bg_act3_molten_1797346955668.jpg';
import sanctumSkyUrl from '../assets/images/bg_act4_sanctum_1797346956065.jpg';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getActMap, getUnfinishedNode } from '../game/runMap/mapGenerator';
import type {
  CastPlan,
  FlatDefenseProfile,
  ActMap,
  RunNodeType,
  RunState,
  WaveModifierId,
} from '../game/types';
import { useChartFlight } from '../hooks/useChartFlight';
import { useElementSize } from '../hooks/useElementSize';
import { layoutSkyChart, routePath } from '../ui/skyChartLayout';
import { MapToken, type MapTokenState } from './MapTokens';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { PlaneFigure } from './PlaneFigure';
import { FlightStripBar } from './TactileChrome';

interface RunMapScreenProps {
  run: RunState;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  reachableNodeIds: Set<string>;
  /** False while a menu or a stop covers the chart. */
  active: boolean;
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

/** Ascension 3: a skirmish says what the weather is before you fly into it. */
const BAD_WEATHER: Partial<Record<WaveModifierId, string>> = {
  flak_barrage: 'Skirmish in flak',
  high_altitude_crosswind: 'Skirmish in crosswind',
};

/** The chart is painted with the same sky the Act is fought in. */
const SKY_BY_BIOME: Record<ActMap['biomeAct'], string> = {
  1: twilightSkyUrl,
  2: cavernsSkyUrl,
  3: moltenSkyUrl,
  4: sanctumSkyUrl,
};

function FlightHint() {
  return (
    <>
      <span className="hidden pointer-fine:inline">
        Fly with <span className="wh-keycap">WASD</span> and hold over a stop to land
      </span>
      <span className="pointer-fine:hidden">Drag to fly, hold over a stop to land</span>
    </>
  );
}

export function RunMapScreen({
  run,
  castPlan,
  defenseProfile,
  chainReadout,
  reachableNodeIds,
  active,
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

  const layout = useMemo(
    () => (size ? layoutSkyChart(actMap.nodes, actMap.rows, size.width, size.height) : null),
    [actMap, size]
  );

  // After quitting mid-fight the plane waits at the stop before it and flies in again.
  const unfinished = getUnfinishedNode(actMap, run.currentNodeId);
  const parkedAt = unfinished
    ? (actMap.nodes.find((n) => n.visited && n.nextIds.includes(unfinished.id))?.id ?? null)
    : run.currentNodeId;
  const origin = layout
    ? ((parkedAt && layout.positions.get(parkedAt)) || layout.launchPoint)
    : null;
  const bossId = actMap.nodes.find((n) => n.type === 'boss')?.id;
  const planeSize = layout ? Math.round(layout.tokenSize * 0.95) : 0;
  const showFlightHint = run.nodesCleared < 2;
  const pickOrder = actMap.nodes.filter((n) => reachableNodeIds.has(n.id)).map((n) => n.id);
  const flight = useChartFlight({
    layout,
    size,
    origin,
    openStops: pickOrder.map((id) => ({
      id,
      radius: layout
        ? (id === bossId ? layout.bossSize : layout.tokenSize) * 0.55
        : 0,
    })),
    planeSize,
    active,
    onArrive: onSelectNode,
  });

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0D1020] text-[#FAF2E2] select-none overflow-hidden">
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          ref={flight.skyRef}
          src={SKY_BY_BIOME[actMap.biomeAct]}
          alt=""
          className="map-sky w-full h-full object-cover object-center"
        />
        <div className="map-sky-shade absolute inset-0" />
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
          <h1 className="font-display text-lg sm:text-2xl font-bold text-[#FFF1CE] leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
            {actMap.title}
          </h1>
          <p className="font-display italic text-xs sm:text-sm text-[#F0DDB4] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {unfinished
              ? 'Finish this fight to fly on'
              : run.currentNodeId
                ? 'Where to next?'
                : 'Pick your first fight'}
          </p>
          {showFlightHint && (
            <p className="text-xs sm:text-sm text-[#FFF1CE] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <FlightHint />
            </p>
          )}
        </div>

        <div
          ref={chartRef}
          role="group"
          aria-label={`${actMap.title} sky chart`}
          className="relative w-full max-w-[1240px] flex-1 min-h-0 touch-none"
          {...flight.chartHandlers}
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
                <path ref={flight.trailRef} className="map-trail" />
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
                const name = isBoss
                  ? actMap.bossName
                  : node.type === 'skirmish' && node.skyEventModifier
                    ? BAD_WEATHER[node.skyEventModifier]
                    : copy.name;
                const hotkey = pickOrder.indexOf(node.id) + 1;
                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!reachable}
                    data-sfx="none"
                    data-hotkey={reachable ? hotkey : undefined}
                    onClick={() => flight.flyTo(node.id)}
                    aria-label={`${name}. ${
                      reachable ? copy.reward : node.visited ? 'Cleared' : 'Not reachable yet'
                    }`}
                    className={`map-node group absolute -translate-x-1/2 -translate-y-1/2 ${
                      reachable ? 'cursor-pointer z-10' : 'cursor-default'
                    } ${flight.autoTo === node.id ? 'map-node-target' : ''}`}
                    style={{ left: pos.x, top: pos.y, width: px, height: px }}
                  >
                    <MapToken type={node.type} state={state} bossKind={actMap.bossKind} />
                    {flight.landingOn === node.id && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 100 100"
                        className="absolute inset-[-16%] w-[132%] h-[132%] -rotate-90"
                      >
                        <circle cx="50" cy="50" r="46" fill="none" stroke="#1B0F05" strokeOpacity="0.6" strokeWidth="7" />
                        <circle
                          ref={flight.ringRef}
                          cx="50"
                          cy="50"
                          r="46"
                          fill="none"
                          stroke="#FFD34D"
                          strokeWidth="5"
                          pathLength={1}
                          strokeDasharray="1"
                          strokeDashoffset={1}
                        />
                      </svg>
                    )}
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 top-full whitespace-nowrap text-center leading-tight font-display ${
                        reachable ? 'map-tag' : 'map-label'
                      } ${node.visited && !reachable ? 'opacity-70' : ''}`}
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
                        <span className="block short:hidden text-[10.5px] font-sans font-semibold text-[#6B3A12]">
                          {copy.reward}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}

              <div
                ref={flight.planeRef}
                aria-hidden="true"
                className="absolute left-0 top-0 z-20 pointer-events-none flex items-center justify-center opacity-0"
                style={{ width: planeSize, height: planeSize }}
              >
                <PlaneFigure planeId={run.planeId} fit="width" className="w-full map-lift" />
              </div>

              <div
                ref={flight.stickRef}
                aria-hidden="true"
                className="absolute left-0 top-0 z-30 pointer-events-none opacity-0"
              >
                <span className="absolute -left-[46px] -top-[46px] w-[92px] h-[92px] rounded-full border-2 border-[#FFE3A0]/70 bg-black/25" />
                <span
                  ref={flight.knobRef}
                  className="absolute -left-5 -top-5 w-10 h-10 rounded-full wh-brass-dial"
                />
              </div>

              {showFlightHint && (
                <p
                  className={`hidden short:block absolute bottom-0 left-1/2 -translate-x-1/2 z-10 pointer-events-none whitespace-nowrap rounded-full bg-black/60 px-4 py-0.5 text-xs text-[#FFF1CE] transition-opacity duration-500 ${
                    flight.hasSteered ? 'opacity-0' : ''
                  }`}
                >
                  <FlightHint />
                </p>
              )}
            </>
          )}
        </div>
      </main>

      <PinnedBarrelDock
        barrel={run.barrel}
        castPlan={castPlan}
        chainReadout={chainReadout}
        defaultCollapsedOnCompact
        onSwapSlots={onSwapSlots}
        onMoveSlotToReserve={onMoveSlotToReserve}
        onSwapSlotWithReserve={onSwapSlotWithReserve}
        onDiscardReserve={onDiscardReserve}
        onDiscardSlot={onDiscardSlot}
      />
    </div>
  );
}
