import {
  Check,
  Crown,
  Flame,
  Sparkles,
  Store,
  Swords,
  Wrench,
} from 'lucide-react';
import warRoomChartBg from '../assets/images/ui_bg_warroom_chart_1798115715862.jpg';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getActMap } from '../game/runMap/mapGenerator';
import type {
  CastPlan,
  FlatDefenseProfile,
  RunMapNode,
  RunNodeType,
  RunState,
} from '../game/types';
import { usePortraitOrientation } from '../hooks/useLandscapeGate';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { FlightStripBar } from './TactileChrome';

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

const NODE_TOKEN_META: Record<
  RunNodeType,
  {
    short: string;
    enamelTop: string;
    enamelBot: string;
    rimColor: string;
    iconColor: string;
  }
> = {
  skirmish: {
    short: 'Skirmish',
    enamelTop: '#9A6C34',
    enamelBot: '#5A3A16',
    rimColor: '#F1CA72',
    iconColor: '#FFF4DC',
  },
  elite: {
    short: 'Ace Elite',
    enamelTop: '#B92034',
    enamelBot: '#6B0E1B',
    rimColor: '#F5C469',
    iconColor: '#FFE8E8',
  },
  sky_event: {
    short: 'Sky Event',
    enamelTop: '#2B5B84',
    enamelBot: '#16324C',
    rimColor: '#E8C57B',
    iconColor: '#E0F2FE',
  },
  bazaar: {
    short: 'Bazaar',
    enamelTop: '#E8B647',
    enamelBot: '#996A15',
    rimColor: '#FFF1B8',
    iconColor: '#2A1805',
  },
  hangar: {
    short: 'Hangar',
    enamelTop: '#2D6A52',
    enamelBot: '#173E2F',
    rimColor: '#E5C375',
    iconColor: '#D1FAE5',
  },
  boss: {
    short: 'Act Boss',
    enamelTop: '#C42336',
    enamelBot: '#6D0D1A',
    rimColor: '#F8D481',
    iconColor: '#FFF5D9',
  },
};

function renderNodeIcon(type: RunNodeType, color: string, size: number) {
  const props = {
    width: size,
    height: size,
    color,
    strokeWidth: 2.3,
  };
  switch (type) {
    case 'skirmish':
      return <Swords {...props} />;
    case 'elite':
      return <Flame {...props} />;
    case 'sky_event':
      return <Sparkles {...props} />;
    case 'bazaar':
      return <Store {...props} />;
    case 'hangar':
      return <Wrench {...props} />;
    case 'boss':
      return <Crown {...props} />;
  }
}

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
  const isPortrait = usePortraitOrientation();

  // Adaptive SVG coordinate grid: portrait phones get a tall 420x520 chart with large
  // thumb-sized pins & crisp readable text; landscape/desktop gets the wide 920x430 table spread.
  const mapWidth = isPortrait ? 420 : 920;
  const mapHeight = isPortrait ? 520 : 430;
  const padX = isPortrait ? 66 : 135;
  const padY = isPortrait ? 52 : 58;

  const nodePos = (node: RunMapNode) => {
    const x = padX + node.xNorm * (mapWidth - padX * 2);
    const yFrac = actMap.rows > 1 ? node.row / (actMap.rows - 1) : 0;
    const y = mapHeight - padY - yFrac * (mapHeight - padY * 2);
    return { x, y };
  };

  const nodeById = new Map(actMap.nodes.map((n) => [n.id, n]));

  return (
    <div className="relative w-full h-full flex flex-col bg-[#22140B] text-[#FAF2E2] select-none overflow-hidden">
      {/* Painted 1930s War-Room Parchment Sky Chart Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={warRoomChartBg}
          alt="Unfurled 1930s parchment aeronautical chart clamped to a mahogany war-room table"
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
      </div>

      {/* Top Stitched-Leather Flight Strip */}
      <FlightStripBar
        run={run}
        defenseProfile={defenseProfile}
        subtitle={`${actMap.title} · Boss: ${actMap.bossName}`}
        onOpenSettings={onOpenSettings}
        onAbandonRun={onAbandonRun}
      />

      {/* Interactive Branching Sky Chart Over Parchment */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-2.5 sm:px-8 py-1 overflow-hidden">
        {/* Hand-Lettered Chart Title Stamp */}
        <div className="mb-0.5 sm:mb-1 text-center shrink-0">
          <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-0.5 sm:py-1 rounded-sm bg-[#2D1A0C]/88 border border-[#C6923A]/80 shadow-md max-w-full">
            <span className="font-display text-xs sm:text-base font-bold text-[#FCE9BD] tracking-wide truncate">
              {actMap.title}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[#A87D36]">·</span>
            <span className="hidden sm:inline text-[11px] font-mono-tabular font-semibold text-[#E8C98F]">
              {run.currentNodeId
                ? 'Plot next waypoint along the dotted route'
                : 'Select your launch sortie at the base row'}
            </span>
          </div>
        </div>

        {/* SVG Branching Flight Chart */}
        <div className="w-full max-w-[980px] flex-1 min-h-0 flex items-center justify-center">
          <svg
            viewBox={`0 0 ${mapWidth} ${mapHeight}`}
            className={`w-full h-full overflow-visible ${
              isPortrait ? 'max-h-full' : 'max-h-[450px]'
            }`}
            role="region"
            aria-label={`Act ${run.act} branching sky chart`}
          >
            <defs>
              <filter id="wh-pin-shadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#1C0E05" floodOpacity="0.58" />
              </filter>
              <filter id="wh-gold-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#F5B841" floodOpacity="0.85" />
              </filter>
              {Object.entries(NODE_TOKEN_META).map(([type, meta]) => (
                <linearGradient key={type} id={`wh-enamel-${type}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={meta.enamelTop} />
                  <stop offset="100%" stopColor={meta.enamelBot} />
                </linearGradient>
              ))}
            </defs>

            {/* Hand-Inked Dotted Flight Paths */}
            {actMap.nodes.map((node) => {
              const from = nodePos(node);
              return node.nextIds.map((nextId) => {
                const target = nodeById.get(nextId);
                if (!target) return null;
                const to = nodePos(target);
                const isTraversed = node.visited && target.visited;
                const isReachableEdge =
                  (node.id === run.currentNodeId || !run.currentNodeId) &&
                  reachableNodeIds.has(target.id);

                const midX = (from.x + to.x) * 0.5 + (to.x - from.x) * 0.08;
                const midY = (from.y + to.y) * 0.5;
                const d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;

                return (
                  <g key={`${node.id}-${nextId}`}>
                    {isReachableEdge && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#F5B841"
                        strokeWidth={6}
                        strokeOpacity={0.35}
                        strokeLinecap="round"
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke={
                        isTraversed
                          ? '#265E44'
                          : isReachableEdge
                            ? '#8A2218'
                            : '#5A3B1E'
                      }
                      strokeWidth={isTraversed ? 3.5 : isReachableEdge ? 3.2 : 2.2}
                      strokeDasharray={isTraversed ? undefined : '7 7'}
                      strokeOpacity={isTraversed ? 0.9 : isReachableEdge ? 0.95 : 0.58}
                      strokeLinecap="round"
                    />
                  </g>
                );
              });
            })}

            {/* Embossed Enamel & Brass Map Pin Medallions */}
            {actMap.nodes.map((node) => {
              const { x, y } = nodePos(node);
              const meta = NODE_TOKEN_META[node.type];
              const isReachable = reachableNodeIds.has(node.id);
              const isCurrent = run.currentNodeId === node.id;
              const isBoss = node.type === 'boss';
              const r = isBoss ? (isPortrait ? 30 : 32) : isPortrait ? 24 : 23;

              return (
                <g
                  key={node.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => isReachable && onSelectNode(node.id)}
                  role={isReachable ? 'button' : undefined}
                  tabIndex={isReachable ? 0 : undefined}
                  aria-label={`${meta.short}${isBoss ? ` — ${actMap.bossName}` : ''}${
                    isReachable ? ' (Select sortie)' : node.visited ? ' (Cleared)' : ''
                  }`}
                  onKeyDown={(e) => {
                    if (isReachable && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectNode(node.id);
                    }
                  }}
                  className={isReachable ? 'cursor-pointer group' : 'cursor-default'}
                >
                  {/* Generous invisible thumb hit target on reachable pins */}
                  {isReachable && (
                    <circle r={r + 14} fill="transparent" />
                  )}

                  {/* Reachable Ink-Gold Beacon Ring */}
                  {isReachable && (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke="#9F1C26"
                      strokeWidth={2.6}
                      strokeDasharray="5 4"
                      filter="url(#wh-gold-glow)"
                    />
                  )}

                  {/* Boss Wax-Seal Scalloped Rim */}
                  {isBoss && (
                    <circle
                      r={r + 5}
                      fill="#7D111E"
                      stroke="#4C0810"
                      strokeWidth={2}
                      filter="url(#wh-pin-shadow)"
                    />
                  )}

                  {/* Outer Brass Rim */}
                  <circle
                    r={r + 2.5}
                    fill={
                      isReachable
                        ? '#F5CC72'
                        : isCurrent
                          ? '#34D399'
                          : node.visited
                            ? '#7A684C'
                            : '#B8893A'
                    }
                    stroke="#2B180A"
                    strokeWidth={1.8}
                    filter={isBoss ? undefined : 'url(#wh-pin-shadow)'}
                  />

                  {/* Inner Enamel Disc */}
                  <circle
                    r={r - 1.5}
                    fill={
                      node.visited && !isCurrent
                        ? '#4B3E2B'
                        : `url(#wh-enamel-${node.type})`
                    }
                    stroke={meta.rimColor}
                    strokeWidth={1.2}
                    opacity={isReachable || node.visited || isCurrent ? 1 : 0.78}
                  />

                  {/* Center Icon or Cleared Stamp */}
                  <g transform={`translate(${-(isBoss ? 13 : 10)}, ${-(isBoss ? 13 : 10)})`}>
                    {node.visited && !isCurrent ? (
                      <Check width={isBoss ? 26 : 20} height={isBoss ? 26 : 20} color="#D4E8C6" strokeWidth={2.8} />
                    ) : (
                      renderNodeIcon(
                        node.type,
                        meta.iconColor,
                        isBoss ? 26 : 20
                      )
                    )}
                  </g>

                  {/* Crisp Ink Label Directly on Parchment */}
                  <g transform={`translate(0, ${r + 16})`}>
                    <rect
                      x={isBoss ? -72 : -44}
                      y={-11}
                      width={isBoss ? 144 : 88}
                      height={19}
                      rx={3}
                      fill="#F3E5C2"
                      fillOpacity={isReachable || isBoss ? 0.94 : 0.78}
                      stroke={isReachable ? '#8F5F1A' : 'none'}
                      strokeWidth={1}
                    />
                    <text
                      y={2.5}
                      textAnchor="middle"
                      fill={
                        isReachable
                          ? '#2B1306'
                          : node.visited
                            ? '#5E4B33'
                            : '#3E2712'
                      }
                      fontSize={isBoss ? 12.5 : isPortrait ? 12 : 11}
                      fontWeight={isReachable || isBoss ? 800 : 700}
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {isBoss ? actMap.bossName : meta.short}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Compact Mobile Prompt vs Full Desktop Ink Legend */}
        <div className="sm:hidden shrink-0 mt-0.5 px-3 py-0.5 rounded-sm bg-[#F3E5C2]/90 border border-[#9B6E2A]/70 text-[10.5px] font-mono-tabular font-bold text-[#36200D]">
          {run.currentNodeId
            ? 'Tap a glowing pin to fly next'
            : 'Tap a glowing base pin to launch'}
        </div>

        <div className="hidden sm:flex shrink-0 mt-1 flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-1 rounded-sm bg-[#F3E5C2]/88 border border-[#9B6E2A]/70 text-[11px] font-mono-tabular font-bold text-[#36200D] shadow-sm">
          <span>Skirmish: Draft + Scrip</span>
          <span aria-hidden="true" className="text-[#9B6E2A]">·</span>
          <span className="text-[#991B28]">Ace Elite: Relic + Draft</span>
          <span aria-hidden="true" className="text-[#9B6E2A]">·</span>
          <span className="text-[#1E4B73]">Sky Event: Bonus Tune-Up</span>
          <span aria-hidden="true" className="text-[#9B6E2A]">·</span>
          <span className="text-[#784A08]">Bazaar: Spend Scrip</span>
          <span aria-hidden="true" className="text-[#9B6E2A]">·</span>
          <span className="text-[#19543D]">Hangar: Repair / Upgrade+</span>
        </div>
      </main>

      {/* Pinned Brass Ordnance Barrel Rack */}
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
