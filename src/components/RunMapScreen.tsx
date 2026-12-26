import { useMemo } from 'react';
import { getBossPlace } from '../game/biomes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getActBossRelic } from '../game/relics/relicOffers';
import { getActMap, getUnfinishedNode } from '../game/runMap/mapGenerator';
import {
  AIRSPACE_FRONT_SPECS,
  SKIRMISH_INTEL_SPECS,
  type AirspaceFrontSpec,
} from '../game/runMap/routeFeatures';
import { BIOME_BACKGROUND_URLS } from '../game/sprites';
import { WAVE_MODIFIERS } from '../game/waveModifiers';
import type {
  CastPlan,
  FlatDefenseProfile,
  RelicDef,
  RunMapNode,
  RunNodeType,
  RunState,
  WaveModifierId,
} from '../game/types';
import { useChartFlight } from '../hooks/useChartFlight';
import { useElementSize } from '../hooks/useElementSize';
import { layoutSkyChart, routePath } from '../ui/skyChartLayout';
import { MapToken, type MapTokenState } from './MapTokens';
import { RelicCharm } from './ModuleIcon';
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

interface NodeCopy {
  name: string;
  shortName?: string;
  reward: string;
  shortReward: string;
  weather?: string;
}

const NODE_COPY: Record<Exclude<RunNodeType, 'boss'>, NodeCopy> = {
  skirmish: { name: 'Skirmish', reward: 'Module + Scrip', shortReward: 'Module' },
  elite: { name: 'Ace Elite', reward: 'Relic + Module', shortReward: 'Relic' },
  sky_event: { name: 'Sky Event', reward: 'Module + Tune-Up', shortReward: 'Tune-Up' },
  bazaar: { name: 'Gilded Baron', shortName: 'Baron', reward: 'Catch him: Bazaar', shortReward: 'Bazaar' },
  hangar: { name: 'Hangar', reward: 'Repair or refit', shortReward: 'Repair' },
};

/** Ascension 3: a skirmish says what the weather is before you fly into it. */
const BAD_WEATHER: Partial<Record<WaveModifierId, string>> = {
  flak_barrage: 'in flak',
  high_altitude_crosswind: 'in crosswind',
};

/** The relic only this act's boss has, so the player can draft towards it. */
function BossRelicPill({ relic, holder }: { relic: RelicDef; holder: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/55 border border-[#E11D48]/60 px-2.5 py-0.5 short:py-0 text-[11px] sm:text-xs font-sans text-left text-[#F5E6CB]">
      <RelicCharm id={relic.id} className="w-6 h-6 short:w-5 short:h-5" />
      <span>
        <b className="text-[#FFE3A0]">
          {holder} carries {relic.name}.
        </b>
        <span className="short:hidden"> {relic.summary}</span>
      </span>
    </span>
  );
}

function getNodeCopy(node: RunMapNode, bossName: string, act: 1 | 2 | 3): NodeCopy {
  if (node.type === 'boss') {
    const reward = act === 3 ? 'The last fight' : '+2 Chambers + Relic';
    return { name: bossName, reward, shortReward: reward };
  }
  if (node.type === 'skirmish' && node.skirmishIntel) {
    const intel = SKIRMISH_INTEL_SPECS[node.skirmishIntel];
    const weather = node.skyEventModifier && BAD_WEATHER[node.skyEventModifier];
    return { name: intel.name, shortName: intel.shortName, reward: intel.rewardLine, shortReward: intel.shortTag, weather };
  }
  if (node.type === 'sky_event' && node.skyEventModifier) {
    const spec = WAVE_MODIFIERS[node.skyEventModifier];
    return {
      name: spec.name,
      shortName: 'Sky Event',
      reward: 'Module + Tune-Up',
      shortReward: 'Tune-Up',
    };
  }
  return NODE_COPY[node.type];
}

function FrontPill({ front }: { front: AirspaceFrontSpec }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-black/55 border px-2.5 py-0.5 short:py-0 text-[11px] font-sans font-semibold text-[#FFF4DC]"
      style={{ borderColor: `${front.accentHex}88` }}
    >
      <span
        aria-hidden="true"
        className="inline-block w-2 h-2 rounded-full"
        style={{ backgroundColor: front.accentHex }}
      />
      <span style={{ color: front.accentHex }}>{front.name}</span>
      <span className="text-[#E6D4B8]">· {front.shortRule}</span>
    </span>
  );
}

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
  // Stops in a row sit side by side with little room for their names.
  const tightRow = layout !== null && layout.heading === 'east' && !layout.roomyLabels;
  const bossRelic = getActBossRelic(run);
  const relicPill = bossRelic && (
    <BossRelicPill relic={bossRelic} holder={run.act === 3 ? 'The first ace' : actMap.bossName} />
  );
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
          src={BIOME_BACKGROUND_URLS[getBossPlace(actMap.bossKind).id]}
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
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
            <p className="font-display italic text-xs sm:text-sm text-[#F0DDB4] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {unfinished
                ? 'Finish this fight to fly on'
                : run.currentNodeId
                  ? 'Where to next?'
                  : 'Pick your first fight'}
            </p>
            {actMap.airspaceFront && <FrontPill front={AIRSPACE_FRONT_SPECS[actMap.airspaceFront]} />}
          </div>
          {relicPill && <div className="mt-1">{relicPill}</div>}
          {showFlightHint && (
            <p className="text-xs sm:text-sm text-[#FFF1CE] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <FlightHint />
            </p>
          )}
        </div>

        {(actMap.airspaceFront || relicPill) && (
          <div className="hidden short:flex shrink-0 justify-center gap-2 pt-0.5">
            {actMap.airspaceFront && <FrontPill front={AIRSPACE_FRONT_SPECS[actMap.airspaceFront]} />}
            {relicPill}
          </div>
        )}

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
                {/* Airspace Front weather corridor bands */}
                {actMap.nodes.map((node) => {
                  const frontId = node.airspaceFront;
                  if (!frontId) return null;
                  const front = AIRSPACE_FRONT_SPECS[frontId];
                  return node.nextIds.map((nextId) => {
                    const from = layout.positions.get(node.id);
                    const to = layout.positions.get(nextId);
                    const next = actMap.nodes.find((n) => n.id === nextId);
                    if (!from || !to || !next || next.airspaceFront !== frontId) {
                      return null;
                    }
                    const d = routePath(from, to);
                    return (
                      <g key={`front-${node.id}-${nextId}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={front.bandRgba}
                          strokeWidth={Math.round(layout.tokenSize * 0.68)}
                          strokeLinecap="round"
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={front.accentHex}
                          strokeOpacity={0.5}
                          strokeWidth={2}
                          strokeDasharray="6 6"
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  });
                })}
                {actMap.nodes.map((node) => {
                  if (!node.airspaceFront) return null;
                  const pos = layout.positions.get(node.id);
                  if (!pos) return null;
                  const front = AIRSPACE_FRONT_SPECS[node.airspaceFront];
                  const r = layout.tokenSize * 0.6;
                  return (
                    <circle
                      key={`front-node-${node.id}`}
                      cx={pos.x}
                      cy={pos.y}
                      r={r}
                      fill={front.bandRgba}
                      stroke={front.accentHex}
                      strokeOpacity={0.55}
                      strokeWidth={1.5}
                    />
                  );
                })}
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
                const copy = getNodeCopy(node, actMap.bossName, run.act);
                const front = node.airspaceFront ? AIRSPACE_FRONT_SPECS[node.airspaceFront] : null;
                const hotkey = pickOrder.indexOf(node.id) + 1;
                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!reachable}
                    data-sfx="none"
                    data-hotkey={reachable ? hotkey : undefined}
                    onClick={() => flight.flyTo(node.id)}
                    aria-label={`${copy.name}${copy.weather ? ` ${copy.weather}` : ''}${front ? ` (${front.name})` : ''}. ${
                      reachable
                        ? copy.reward
                        : node.visited
                          ? 'Cleared'
                          : `${copy.reward}. Not reachable yet`
                    }`}
                    className={`map-node group absolute -translate-x-1/2 -translate-y-1/2 ${
                      reachable ? 'cursor-pointer z-10' : 'cursor-default'
                    } ${flight.autoTo === node.id ? 'map-node-target' : ''}`}
                    style={{ left: pos.x, top: pos.y, width: px, height: px }}
                  >
                    <MapToken
                      type={node.type}
                      skirmishIntel={node.skirmishIntel}
                      state={state}
                      bossKind={actMap.bossKind}
                    />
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
                      className={`absolute left-1/2 -translate-x-1/2 top-full text-center leading-tight font-display ${
                        reachable ? 'map-tag' : 'map-label'
                      } ${node.visited && !reachable ? 'opacity-70' : ''} ${
                        isBoss && tightRow ? 'w-28' : 'whitespace-nowrap'
                      }`}
                    >
                      <span className="block text-xs sm:text-[13px] font-bold">
                        {reachable && pickOrder.length > 1 && (
                          <span className="hidden pointer-fine:inline-block wh-keycap mr-1">
                            {hotkey}
                          </span>
                        )}
                        {front && (
                          <span
                            aria-hidden="true"
                            className="inline-block w-2 h-2 rounded-full mr-1 align-middle"
                            style={{ backgroundColor: front.accentHex }}
                          />
                        )}
                        {(tightRow && copy.shortName) || copy.name}
                        {copy.weather && <span className="block text-[10.5px]">{copy.weather}</span>}
                      </span>
                      {!node.visited && (
                        <span
                          className={`block text-[10.5px] font-sans font-semibold ${
                            reachable ? 'text-[#6B3A12]' : ''
                          }`}
                        >
                          {layout.roomyLabels ? copy.reward : copy.shortReward}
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
