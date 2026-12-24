import {
  Check,
  Crown,
  Flame,
  Flag,
  Heart,
  Settings,
  Shield,
  Sparkles,
  Store,
  Swords,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getRelicDef } from '../game/relics/relicCatalog';
import { getActMap } from '../game/runMap/mapGenerator';
import type {
  CastPlan,
  FlatDefenseProfile,
  RunMapNode,
  RunNodeType,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';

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

const NODE_META: Record<
  RunNodeType,
  { short: string; color: string; border: string; bg: string }
> = {
  skirmish: {
    short: 'Skirmish',
    color: '#F4EFE6',
    border: '#64748B',
    bg: '#162032',
  },
  elite: {
    short: 'Ace Elite',
    color: '#FB7185',
    border: '#F43F5E',
    bg: '#2A131E',
  },
  sky_event: {
    short: 'Sky Event',
    color: '#7DD3FC',
    border: '#38BDF8',
    bg: '#102436',
  },
  bazaar: {
    short: 'Bazaar',
    color: '#F5C563',
    border: '#D4A048',
    bg: '#281F10',
  },
  hangar: {
    short: 'Hangar',
    color: '#34D399',
    border: '#10B981',
    bg: '#0E261E',
  },
  boss: {
    short: 'Act Boss',
    color: '#FDE047',
    border: '#F59E0B',
    bg: '#311D0C',
  },
};

function renderNodeIcon(type: RunNodeType, className: string) {
  switch (type) {
    case 'skirmish':
      return <Swords className={className} />;
    case 'elite':
      return <Flame className={className} />;
    case 'sky_event':
      return <Sparkles className={className} />;
    case 'bazaar':
      return <Store className={className} />;
    case 'hangar':
      return <Wrench className={className} />;
    case 'boss':
      return <Crown className={className} />;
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
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [hoveredRelicId, setHoveredRelicId] = useState<string | null>(null);

  const actMap = getActMap(run.map, run.act);
  const plane = getStarterPlane(run.planeId);

  // Layout map bottom-to-top (Row 0 at bottom -> Boss at top) inside clean SVG coordinate frame
  const mapWidth = 860;
  const mapHeight = 420;
  const padX = 110;
  const padY = 52;

  const nodePos = (node: RunMapNode) => {
    const x = padX + node.xNorm * (mapWidth - padX * 2);
    const yFrac = actMap.rows > 1 ? node.row / (actMap.rows - 1) : 0;
    // Row 0 near bottom, Boss near top
    const y = mapHeight - padY - yFrac * (mapHeight - padY * 2);
    return { x, y };
  };

  const nodeById = new Map(actMap.nodes.map((n) => [n.id, n]));
  const hoveredRelic = hoveredRelicId
    ? getRelicDef(hoveredRelicId as RunState['relicIds'][number])
    : null;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0B111E] text-[#FAF2E2] select-none overflow-hidden">
      {/* Top Flight Status Bar */}
      <header className="shrink-0 px-4 sm:px-6 py-3 bg-[#101725] border-b border-[#D4A048]/35 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular">
          <div className="font-display text-base font-bold text-[#FAF2E2]">
            {actMap.title}
          </div>
          <span className="text-[#9AA5B8]">
            {plane.name}
            {run.ascension > 0 ? ` · Ascension ${run.ascension}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold">
            <Heart className="w-3.5 h-3.5" />
            <span>
              {run.hull}/{defenseProfile.maxHull} Hull
            </span>
          </span>
          {defenseProfile.startShield > 0 && (
            <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
              <Shield className="w-3.5 h-3.5" />
              <span>+{defenseProfile.startShield} Shield</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[#F5C563] font-semibold">
            <BrassScripIcon className="w-3.5 h-3.5" />
            <span>{run.brassScrip} Scrip</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="wh-btn-steel h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmAbandon) {
                setConfirmAbandon(true);
                return;
              }
              setConfirmAbandon(false);
              onAbandonRun();
            }}
            onMouseLeave={() => setConfirmAbandon(false)}
            className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              confirmAbandon ? 'wh-btn-crimson' : 'wh-btn-steel text-[#CBD5E1]'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{confirmAbandon ? 'Confirm Abandon' : 'Abandon Run'}</span>
          </button>
        </div>
      </header>

      {/* Relic Strip */}
      <div className="shrink-0 px-4 sm:px-6 py-2 bg-[#0D1320] border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8]">
            Relics ({run.relicIds.length}):
          </span>
          {run.relicIds.map((id) => {
            const r = getRelicDef(id);
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => setHoveredRelicId(id)}
                onMouseLeave={() => setHoveredRelicId(null)}
                onFocus={() => setHoveredRelicId(id)}
                onBlur={() => setHoveredRelicId(null)}
                className="px-2 py-0.5 rounded bg-[#141C2B] border border-[#2C3950] hover:border-[#D4A048] text-[11px] font-medium transition-colors cursor-default"
                style={{ color: r.accentColor }}
              >
                {r.name}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-[#CBD5E1] truncate max-w-[460px]">
          {hoveredRelic ? (
            <span>
              <strong style={{ color: hoveredRelic.accentColor }}>
                {hoveredRelic.name}:
              </strong>{' '}
              {hoveredRelic.summary}
            </span>
          ) : (
            <span className="text-[#8A97AB]">
              Boss ahead: <strong className="text-[#F5C563]">{actMap.bossName}</strong> · {actMap.bossSubtitle}
            </span>
          )}
        </div>
      </div>

      {/* Main Sky Chart Canvas */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-[920px] rounded-xl bg-[#101827] border border-[#D4A048]/30 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#9AA5B8] mb-2">
            <span>
              Select any highlighted route node to launch ·{' '}
              <span className="text-[#F5C563]">Ascend toward {actMap.bossName}</span>
            </span>
            <span className="font-mono-tabular">
              Cleared {run.nodesCleared} nodes · Score {run.score.toLocaleString()}
            </span>
          </div>

          <div className="relative w-full aspect-[860/420] min-h-[280px]">
            <svg
              viewBox={`0 0 ${mapWidth} ${mapHeight}`}
              className="w-full h-full overflow-visible"
              role="img"
              aria-label={`${actMap.title} branching flight chart`}
            >
              {/* Route edges */}
              {actMap.nodes.map((node) => {
                const from = nodePos(node);
                return node.nextIds.map((nextId) => {
                  const target = nodeById.get(nextId);
                  if (!target) return null;
                  const to = nodePos(target);
                  const isActivePath =
                    (node.id === run.currentNodeId && reachableNodeIds.has(nextId)) ||
                    (node.cleared && target.visited);
                  return (
                    <line
                      key={`${node.id}-${nextId}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isActivePath ? '#F5C563' : '#334155'}
                      strokeWidth={isActivePath ? 3 : 2}
                      strokeDasharray={isActivePath ? undefined : '6 5'}
                      strokeOpacity={isActivePath ? 0.92 : 0.65}
                    />
                  );
                });
              })}
            </svg>

            {/* Interactive HTML buttons positioned cleanly over SVG nodes */}
            {actMap.nodes.map((node) => {
              const pos = nodePos(node);
              const meta = NODE_META[node.type];
              const isReachable = reachableNodeIds.has(node.id);
              const isCurrent = run.currentNodeId === node.id;
              const isCleared = node.cleared;

              return (
                <button
                  key={node.id}
                  type="button"
                  disabled={!isReachable}
                  onClick={() => isReachable && onSelectNode(node.id)}
                  style={{
                    left: `${(pos.x / mapWidth) * 100}%`,
                    top: `${(pos.y / mapHeight) * 100}%`,
                    borderColor: isReachable
                      ? '#F5C563'
                      : isCleared
                        ? '#34D399'
                        : meta.border,
                    backgroundColor: meta.bg,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border-2 px-3 py-2 min-w-[116px] flex items-center gap-2 transition-transform ${
                    isReachable
                      ? 'cursor-pointer hover:scale-105 shadow-[0_0_20px_rgba(245,197,99,0.35)] ring-1 ring-[#F5C563]/70'
                      : isCurrent || isCleared
                        ? 'opacity-90 cursor-default'
                        : 'opacity-55 cursor-not-allowed'
                  }`}
                >
                  <span style={{ color: meta.color }} className="shrink-0">
                    {isCleared ? (
                      <Check className="w-4 h-4 text-emerald-300" />
                    ) : isCurrent ? (
                      <Flag className="w-4 h-4 text-[#F5C563]" />
                    ) : (
                      renderNodeIcon(node.type, 'w-4 h-4')
                    )}
                  </span>
                  <div className="text-left min-w-0">
                    <div
                      className="text-xs font-bold leading-tight truncate"
                      style={{ color: isReachable ? '#FAF2E2' : meta.color }}
                    >
                      {node.type === 'boss' ? actMap.bossName : meta.short}
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#9AA5B8] truncate">
                      {isCleared
                        ? 'Cleared'
                        : isReachable
                          ? 'Fly here'
                          : `Row ${node.row + 1}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Persistent Pinned Barrel Dock */}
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
