import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type DragEvent } from 'react';
import { soundEngine } from '../game/audio';
import { twinBreechSplitAt } from '../game/chainCompiler';
import {
  type ChainReadoutSummary,
  describeCounterweightWarning,
  getAllTriggerLinks,
  getBarrelChains,
  getCompiledNodeAtSlot,
  getLinkByTriggerSlot,
  getLinkPower,
  type LinkPowerInfo,
} from '../game/chainReadout';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { ModuleLocation } from '../game/runMap/hangar';
import { canSellModule, getModuleSalePrice } from '../game/runMap/scripPay';
import type { BarrelState, CastPlan, ModuleItem, RetrofitId } from '../game/types';
import { AIRFRAME_RETROFITS } from '../game/upgrades/airframeRetrofits';
import { BrassScripIcon } from './BrassScripIcon';
import { ModuleIcon } from './ModuleIcon';
import { GlossaryText } from './Term';

interface PinnedBarrelDockProps {
  barrel: BarrelState;
  castPlan: CastPlan;
  chainReadout: ChainReadoutSummary;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onSellModule: (location: ModuleLocation, index: number) => void;
  /** Optional interactive slot-picking mode (used when applying a Slot Enchantment). */
  highlightSlotsForEnchant?: boolean;
  onSelectSlotForEnchant?: (slotIdx: number) => void;
  /** Chambers that can be picked in that mode. Defaults to all. */
  canSelectSlotForEnchant?: (slotIdx: number) => boolean;
  enchantHint?: string;
  /** Optional module-picking mode (used by the Field Hangar's anvil and trade-in bench). */
  modulePick?: ModulePick;
  /** The last N chambers were just granted by a boss: rivet them on one by one. */
  newChamberCount?: number;
  /** Collapse into a slim 1-line brass bar by default on mobile/short screens (e.g. Sky Chart). */
  defaultCollapsedOnCompact?: boolean;
}

export interface ModulePick {
  hint: string;
  canPick: (item: ModuleItem, location: 'slot' | 'reserve', index: number) => boolean;
  onPick: (location: 'slot' | 'reserve', index: number) => void;
}

type Selection =
  | { location: 'slot'; index: number }
  | { location: 'reserve'; index: number }
  | null;

const KIND_ACCENT: Record<ModuleItem['kind'], string> = {
  projectile: '#FDBA74',
  modifier: '#E2E8F0',
  multicast: '#6EE7B7',
  trigger: '#7DD3FC',
};

const BARREL_A = {
  pipe: 'from-[#F5AE67] via-[#C66B2B] to-[#6B310F]',
  frame: 'border-[#D98A3D] bg-[#D98A3D]/15',
  plate: 'bg-[#D98A3D] text-[#241304]',
};
const BARREL_B = {
  pipe: 'from-[#8FD3FA] via-[#2F86B8] to-[#0F3B57]',
  frame: 'border-[#4AA5D8] bg-[#4AA5D8]/15',
  plate: 'bg-[#4AA5D8] text-[#04141F]',
};

const GAUGE_BAND_STYLE: Record<
  LinkPowerInfo['band'],
  { border: string; text: string; needle: string }
> = {
  full: { border: 'border-[#34D399]/90', text: 'text-[#6EE7B7]', needle: '#34D399' },
  amber: { border: 'border-[#F59E0B]/90', text: 'text-[#FCD34D]', needle: '#F59E0B' },
  low: { border: 'border-[#94A3B8]/80', text: 'text-[#CBD5E1]', needle: '#94A3B8' },
};

/** Names of the slot-based retrofits on a chamber. */
function collarsAt(barrel: BarrelState, slotIdx: number): string[] {
  return (Object.entries(barrel.retrofitSlots ?? {}) as [RetrofitId, number][]).flatMap(([id, slot]) =>
    slot === slotIdx ? [AIRFRAME_RETROFITS[id].name] : []
  );
}

/** Small brass pressure gauge sitting on the overhead pipe above a linked trigger. */
function LinkPressureGauge({
  info,
  leftPx,
}: {
  info: LinkPowerInfo;
  leftPx: number;
}) {
  const style = GAUGE_BAND_STYLE[info.band];
  // Needle swings from -60 deg (0%) through 0 deg (50%) to +60 deg (100%).
  const needleDeg = -60 + Math.max(0, Math.min(1, info.avgPower)) * 120;
  return (
    <div
      title={info.summary}
      style={{ left: leftPx }}
      className={`pointer-events-none hidden sm:inline-flex short:hidden items-center gap-1 absolute -top-2 -translate-x-1/2 z-20 rounded-full border bg-[#1B1209]/95 px-1.5 py-0.5 shadow-[0_2px_4px_rgba(0,0,0,0.8)] ${style.border}`}
    >
      <svg viewBox="0 0 18 12" className="w-3.5 h-2.5 shrink-0" aria-hidden="true">
        <path
          d="M 2 10 A 7 7 0 0 1 16 10"
          fill="none"
          stroke="#6E522B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <g transform={`translate(9 10) rotate(${needleDeg})`}>
          <line x1="0" y1="0" x2="0" y2="-6.5" stroke={style.needle} strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <circle cx="9" cy="10" r="1.3" fill="#E8C782" />
      </svg>
      <span className={`text-[9.5px] font-mono-tabular font-bold leading-none ${style.text}`}>
        {info.label}
      </span>
    </div>
  );
}

export function PinnedBarrelDock({
  barrel,
  castPlan,
  chainReadout,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onSellModule,
  highlightSlotsForEnchant = false,
  onSelectSlotForEnchant,
  canSelectSlotForEnchant = () => true,
  enchantHint = 'Tap chamber for Tune-Up',
  modulePick,
  newChamberCount = 0,
  defaultCollapsedOnCompact = false,
}: PinnedBarrelDockProps) {
  const [selected, setSelected] = useState<Selection>(null);
  const [hoveredModule, setHoveredModule] = useState<{
    item: ModuleItem;
    slotIdx?: number;
  } | null>(null);
  const [mobileCollapsed, setMobileCollapsed] = useState(defaultCollapsedOnCompact);

  // Arming a tune-up drops any module picked up before it, so the next chamber tap fits the tune-up.
  useEffect(() => {
    if (highlightSlotsForEnchant) setSelected(null);
  }, [highlightSlotsForEnchant]);

  const dragFrom = useRef<NonNullable<Selection> | null>(null);
  // Modules that arrive after the rack is on screen drop into place; the first draw is still.
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);
  const landClass = settled.current ? 'chamber-land' : '';

  const moveModule = (from: NonNullable<Selection>, to: NonNullable<Selection>) => {
    if (from.location === 'slot' && to.location === 'slot') {
      if (from.index !== to.index) onSwapSlots(from.index, to.index);
    } else if (from.location === 'reserve' && to.location === 'slot') {
      onSwapSlotWithReserve(to.index, from.index);
    } else if (from.location === 'slot' && to.location === 'reserve') {
      if (barrel.reserve[to.index]) onSwapSlotWithReserve(from.index, to.index);
      else onMoveSlotToReserve(from.index);
    }
  };

  const dragProps = (at: NonNullable<Selection>, hasItem: boolean) => ({
    draggable: hasItem && !highlightSlotsForEnchant && !modulePick,
    onDragStart: (e: DragEvent) => {
      dragFrom.current = at;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', '');
      setSelected(null);
      setHoveredModule(null);
    },
    onDragOver: (e: DragEvent) => {
      if (dragFrom.current) e.preventDefault();
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      if (!dragFrom.current) return;
      soundEngine.playUiLatch();
      moveModule(dragFrom.current, at);
      dragFrom.current = null;
    },
    onDragEnd: () => {
      dragFrom.current = null;
    },
  });

  // Never keep collapsed when the player must pick a chamber or module
  const forceExpanded = highlightSlotsForEnchant || Boolean(modulePick);
  const isCollapsedOnMobile = mobileCollapsed && !forceExpanded;

  const unusedSet = new Set(castPlan.unusedSlotIndices);
  const unwiredSet = new Set(castPlan.unwiredTriggerIndices);

  const chains = getBarrelChains(castPlan);

  const pickModule = (
    pick: ModulePick,
    item: ModuleItem,
    location: 'slot' | 'reserve',
    index: number
  ) => {
    if (!pick.canPick(item, location, index)) return;
    // The inspection slip would cover whatever the pick opens above the rack.
    setHoveredModule(null);
    pick.onPick(location, index);
  };

  const handleSlotClick = (slotIdx: number) => {
    // A pouch module picked up while a tune-up is armed still goes into the tapped chamber.
    const placingFromReserve = selected?.location === 'reserve';
    if (highlightSlotsForEnchant && onSelectSlotForEnchant && !placingFromReserve) {
      if (canSelectSlotForEnchant(slotIdx)) onSelectSlotForEnchant(slotIdx);
      return;
    }
    const item = barrel.slots[slotIdx];
    if (modulePick) {
      if (item) pickModule(modulePick, item, 'slot', slotIdx);
      return;
    }

    if (!selected) {
      if (item) setSelected({ location: 'slot', index: slotIdx });
      return;
    }

    if (selected.location === 'slot') {
      if (selected.index === slotIdx) {
        setSelected(null);
      } else {
        moveModule(selected, { location: 'slot', index: slotIdx });
        setSelected(null);
      }
      return;
    }

    moveModule(selected, { location: 'slot', index: slotIdx });
    setSelected(null);
  };

  const handleReserveClick = (resIdx: number) => {
    const item = barrel.reserve[resIdx];
    if (modulePick) {
      if (item) pickModule(modulePick, item, 'reserve', resIdx);
      return;
    }

    if (!selected) {
      if (item) setSelected({ location: 'reserve', index: resIdx });
      return;
    }

    if (selected.location === 'reserve') {
      setSelected(selected.index === resIdx ? null : { location: 'reserve', index: resIdx });
      return;
    }

    moveModule(selected, { location: 'reserve', index: resIdx });
    setSelected(null);
  };

  const selectedModuleInfo: { item: ModuleItem; slotIdx?: number } | null = (() => {
    if (!selected) return null;
    if (selected.location === 'slot') {
      const item = barrel.slots[selected.index];
      return item ? { item, slotIdx: selected.index } : null;
    }
    const item = barrel.reserve[selected.index];
    return item ? { item } : null;
  })();

  // Prioritize selected module on touch & desktop so players can inspect & sell cleanly
  const inspectedModule = selectedModuleInfo ?? hoveredModule;
  const inspectedBp = inspectedModule
    ? MODULE_BLUEPRINTS[inspectedModule.item.archetypeId]
    : null;
  const inspectedEnchant =
    inspectedModule?.slotIdx !== undefined
      ? barrel.enchantments[inspectedModule.slotIdx]
      : null;

  const inspectedReload = (() => {
    if (!inspectedModule || !inspectedBp || inspectedBp.kind !== 'projectile' || !inspectedBp.fireIntervalSec) {
      return null;
    }
    const baseSec =
      (inspectedModule.item.upgraded ? inspectedBp.upgradedFireIntervalSec : inspectedBp.fireIntervalSec) ??
      inspectedBp.fireIntervalSec;
    const compiledNode =
      inspectedModule.slotIdx !== undefined
        ? getCompiledNodeAtSlot(castPlan, inspectedModule.slotIdx)
        : null;
    const compiledSec = compiledNode?.fireIntervalSec ?? baseSec;
    return {
      compiledSec,
      baseSec,
      differs: Math.abs(compiledSec - baseSec) >= 0.01,
    };
  })();

  const inspectedLinkPower =
    inspectedModule?.slotIdx !== undefined
      ? (() => {
          const link = getLinkByTriggerSlot(castPlan, inspectedModule.slotIdx);
          return link ? getLinkPower(castPlan, link.binding) : null;
        })()
      : null;

  const inspectedCounterweightWarning =
    inspectedModule?.slotIdx !== undefined
      ? describeCounterweightWarning(barrel, inspectedModule.slotIdx)
      : null;

  const allTriggerLinks = getAllTriggerLinks(castPlan);

  const canSellSelected =
    selected !== null && canSellModule(barrel, selected.location, selected.index);

  // Twin Breech Split makes two barrels that fire together: show them as two.
  const allSlots = Array.from({ length: barrel.slotCount }, (_, i) => i);
  const splitAt = castPlan.hasTwinBreechSplit ? twinBreechSplitAt(barrel.slotCount) : null;
  // The A and B plates need room, so the chambers give a little.
  const chamberWidth = splitAt === null ? 'sm:w-[116px]' : 'sm:w-[103px]';
  /** Chamber width plus the gap, for placing the pipes above the chambers. */
  const chamberStep = (splitAt === null ? 116 : 103) + 8;
  const barrels =
    splitAt === null
      ? [{ label: null, slots: allSlots, ...BARREL_A }]
      : [
          { label: 'A', slots: allSlots.slice(0, splitAt), ...BARREL_A },
          { label: 'B', slots: allSlots.slice(splitAt), ...BARREL_B },
        ];

  return (
    <section
      aria-label="Pinned Brass Ordnance Barrel Rack"
      className="wh-barrel-rack relative shrink-0 w-full px-2.5 sm:px-6 pt-1.5 short:pt-1 wh-safe-bottom select-none"
    >
      {/* Parchment Floating Inspection & Touch Action Slip */}
      {inspectedModule && inspectedBp && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-40 w-[min(94vw,440px)] wh-parchment-card rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 ${
            selectedModuleInfo ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[#8A5E22]/35 pb-1.5">
            <span className="font-display text-sm sm:text-base font-bold text-[#221409] truncate">
              {inspectedModule.item.name}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {inspectedReload && (
                <span className="inline-flex items-baseline gap-1 rounded border border-[#9E6E24]/70 bg-[#E8C882]/75 px-1.5 py-0.5 text-[10.5px] font-mono-tabular font-bold text-[#3B2106]">
                  <GlossaryText text={`Reload ${inspectedReload.compiledSec.toFixed(2)}s`} />
                  {inspectedReload.differs && (
                    <span className="line-through opacity-60 font-medium">
                      {inspectedReload.baseSec.toFixed(2)}s
                    </span>
                  )}
                </span>
              )}
              <span className="text-[10.5px] sm:text-[11px] font-mono-tabular uppercase tracking-wider font-bold text-[#6E4514]">
                {inspectedModule.item.kind}
                {inspectedModule.item.upgraded ? ' · +' : ''}
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-[#3A240E] leading-relaxed font-medium">
            <GlossaryText
              text={
                inspectedModule.item.upgraded
                  ? inspectedBp.upgradedSummary
                  : inspectedBp.baseSummary
              }
            />
          </p>
          {inspectedLinkPower && (
            <p className="mt-1.5 pt-1.5 border-t border-[#8A5E22]/30 text-[11.5px] text-[#3A240E] font-semibold">
              <GlossaryText text={inspectedLinkPower.summary} />
            </p>
          )}
          {inspectedCounterweightWarning && (
            <p className="mt-1.5 pt-1.5 border-t border-[#8A5E22]/30 text-[11.5px] text-[#8A4600] font-semibold">
              {inspectedCounterweightWarning}
            </p>
          )}
          {inspectedEnchant && (
            <div className="mt-1.5 pt-1.5 border-t border-[#8A5E22]/30 text-[11px] font-mono-tabular font-bold text-[#0F5A45]">
              Slot Tune-Up: {inspectedEnchant.name} ({inspectedEnchant.shortTag})
            </div>
          )}

          {/* Explicit Touch-Friendly Actions when a chamber/pouch is selected */}
          {selectedModuleInfo && selected && (
            <div className="mt-2.5 pt-2 border-t border-[#8A5E22]/35 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-bold text-[#5E3A12]">
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span>Tap another slot to swap</span>
              </span>
              <div className="flex items-center gap-1.5">
                {canSellSelected && (
                  <button
                    type="button"
                    data-sfx="none"
                    onClick={() => {
                      soundEngine.playCoinClink();
                      onSellModule(selected.location, selected.index);
                      setSelected(null);
                    }}
                    className="wh-btn-crimson min-h-[36px] px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Sell</span>
                    <BrassScripIcon size={14} />
                    <span className="text-[#FFD873]">+{getModuleSalePrice(selectedModuleInfo.item)}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="wh-btn-steel min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Done</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="max-w-[1260px] mx-auto space-y-1.5 sm:space-y-2 short:space-y-1">
        {/* Engraved Brass Plaque: Chain Readout + Active Retrofits + Compact Collapse Handle */}
        <div className="flex items-center justify-between gap-2 text-xs px-0.5">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <span className="font-display font-bold text-[#F5CB72] tracking-wide whitespace-nowrap">
              {splitAt === null ? 'Barrel' : 'Twin barrels'}
            </span>
            <span className="text-[#BFA87E] font-mono-tabular text-[11px] whitespace-nowrap">
              {barrel.slots.filter(Boolean).length}/{barrel.slotCount}
            </span>
            <span aria-hidden="true" className="text-[#78592C]">·</span>
            <span
              title={chainReadout.headline}
              className={`text-[#F8EED8] truncate text-[11px] sm:text-xs font-medium ${
                chainReadout.hint ? 'hidden md:tall:inline' : ''
              }`}
            >
              {chainReadout.headline}
            </span>
            {/* Small screens have one line: the advice takes the readout's place */}
            {chainReadout.hint && (
              <span className="md:tall:hidden text-[#BDE6FB] truncate text-[11px] font-semibold">
                {chainReadout.hint}
              </span>
            )}
            {chainReadout.warnings.length > 0 && (
              <span
                title={chainReadout.warnings[0]}
                className="inline-flex items-center gap-1 text-amber-300 font-semibold shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">{chainReadout.warnings[0]}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-[11px] font-mono-tabular shrink-0">
            {barrel.retrofits.length > 0 && (
              <span className="hidden md:inline short:hidden text-[#E6C7FF] font-semibold">
                {barrel.retrofits.map((id) => AIRFRAME_RETROFITS[id].name).join(' · ')}
              </span>
            )}
            {highlightSlotsForEnchant ? (
              <span className="text-emerald-300 font-bold whitespace-nowrap">
                {enchantHint}
              </span>
            ) : modulePick ? (
              <span className="text-[#FDE047] font-bold whitespace-nowrap">
                {modulePick.hint}
              </span>
            ) : selected ? (
              <span className="hidden sm:inline-flex items-center gap-1 text-[#FDE047] font-semibold">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Tap another chamber or pouch to swap</span>
              </span>
            ) : (
              <span className="hidden lg:inline short:hidden text-[#B9A481]">
                Drag modules to rewire
              </span>
            )}

            {/* Mobile & Short-Landscape Collapse/Expand Toggle so phones keep the Sky Chart open */}
            {!forceExpanded && (
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setMobileCollapsed((prev) => !prev);
                }}
                aria-expanded={!isCollapsedOnMobile}
                aria-label={
                  isCollapsedOnMobile
                    ? 'Expand ordnance barrel rack'
                    : 'Collapse ordnance barrel rack'
                }
                className="md:tall:hidden wh-btn-steel min-h-[32px] short:min-h-[28px] px-2.5 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {isCollapsedOnMobile ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5 text-[#F5C563]" />
                    <span>Barrel</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5 text-[#F5C563]" />
                    <span>Hide</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {chainReadout.hint && (
          <p className="hidden md:tall:block px-0.5 text-xs font-semibold text-[#BDE6FB]">
            {chainReadout.hint}
          </p>
        )}

        {/* Single Horizontal Rail on Mobile & Desktop: Brass Chambers + Divider + Leather Wing Reserve */}
        <div
          className={`${
            isCollapsedOnMobile ? 'hidden md:tall:flex' : 'flex'
          } items-stretch gap-2 sm:gap-3 overflow-x-auto hangar-scroll pb-0.5`}
        >
          <div className="flex items-stretch gap-2 sm:gap-3 mx-auto w-max">
          {/* Left-to-Right Brass Chamber Manifold */}
          <div className="flex items-stretch gap-1.5 sm:gap-2 shrink-0">
            {barrels.map((group) => (
              <Fragment key={group.label ?? 'single'}>
                {group.label === 'B' && (
                  <span
                    aria-hidden="true"
                    className="self-center font-display text-2xl font-bold text-[#F8EED8]"
                  >
                    +
                  </span>
                )}
                <div
                  role={group.label ? 'group' : undefined}
                  aria-label={group.label ? `Barrel ${group.label}` : undefined}
                  className={`flex items-stretch ${group.label ? `rounded-xl border-2 pr-1.5 pb-1 ${group.frame}` : ''}`}
                >
                  {group.label && (
                    <span
                      aria-hidden="true"
                      className={`w-7 mr-1.5 -mb-1 rounded-l-[9px] flex items-center justify-center font-display text-lg font-bold ${group.plate}`}
                    >
                      {group.label}
                    </span>
                  )}
                  <div className="relative flex items-stretch gap-1.5 sm:gap-2 pt-1.5 sm:pt-2 short:pt-1 shrink-0">
            {/* One copper pipe per chain: a gap in the pipe means the guns beside it take turns */}
            {chains
              .filter((c) => group.slots.includes(c.start))
              .map((c) => (
                <div
                  key={c.start}
                  aria-hidden="true"
                  style={{
                    left: (c.start - group.slots[0]) * chamberStep + 20,
                    width: (c.end - c.start + 1) * chamberStep - 48,
                  }}
                  className={`pointer-events-none hidden sm:block short:hidden absolute top-1.5 h-1.5 rounded-full bg-gradient-to-b ${group.pipe} shadow-[0_2px_4px_rgba(0,0,0,0.75)] z-0 overflow-hidden`}
                >
                  <span className="conduit-pulse absolute inset-y-0 w-16" />
                </div>
              ))}
            {/* Pressure gauges on the pipe above each linked trigger */}
            {allTriggerLinks
              .filter((l) => group.slots.includes(l.binding.sourceSlotIndex))
              .map((l) => (
                <LinkPressureGauge
                  key={`${l.carrier.sourceSlotIndex}-${l.binding.sourceSlotIndex}-${l.binding.payload.sourceSlotIndex}`}
                  info={getLinkPower(castPlan, l.binding)}
                  leftPx={(l.binding.sourceSlotIndex - group.slots[0]) * chamberStep + (chamberStep - 8) / 2}
                />
              ))}
                    {group.slots.map((idx) => {
              const item = barrel.slots[idx] ?? null;
              const enchant = barrel.enchantments[idx] ?? null;
              const isSelected =
                selected?.location === 'slot' && selected.index === idx;
              const isUnused = unusedSet.has(idx);
              const isUnwired = unwiredSet.has(idx);
              const isPickTarget = Boolean(item && modulePick?.canPick(item, 'slot', idx));
              const isEnchantTarget = highlightSlotsForEnchant && canSelectSlotForEnchant(idx);

              return (
                <div
                  key={idx}
                  className={`relative z-10 shrink-0 flex flex-col items-center ${
                    idx >= barrel.slotCount - newChamberCount ? 'chamber-rivet-on' : ''
                  }`}
                  style={{
                    animationDelay: `${500 + (idx - (barrel.slotCount - newChamberCount)) * 420}ms`,
                  }}
                >
                  {/* Copper feeder nozzle connecting chamber to overhead conduit */}
                  <div
                    aria-hidden="true"
                    className={`hidden sm:block short:hidden w-3 h-2 -mb-0.5 rounded-t-sm border-x border-t border-[#E69C53]/80 ${
                      item?.kind === 'trigger' && !isUnwired
                        ? 'bg-[#7DD3FC] shadow-[0_0_8px_#7DD3FC]'
                        : item && !isUnused && !isUnwired
                        ? 'bg-gradient-to-b from-[#F9B86E] to-[#B05C22]'
                        : 'bg-[#4E341D]'
                    }`}
                  />
                  <button
                    type="button"
                    {...dragProps({ location: 'slot', index: idx }, Boolean(item))}
                    onClick={() => handleSlotClick(idx)}
                    onMouseEnter={() =>
                      item && setHoveredModule({ item, slotIdx: idx })
                    }
                    onMouseLeave={() => setHoveredModule(null)}
                    onFocus={() =>
                      item && setHoveredModule({ item, slotIdx: idx })
                    }
                    onBlur={() => setHoveredModule(null)}
                    className={`wh-chamber-shell relative w-[100px] ${chamberWidth} h-[72px] sm:h-[84px] short:h-[54px] short:w-[104px] rounded-xl px-1.5 sm:px-2 py-1 sm:py-1.5 flex flex-col justify-between text-left transition-transform cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#FDE047] -translate-y-1 brightness-115'
                        : isEnchantTarget
                          ? 'outline-2 outline-emerald-400 hover:-translate-y-0.5'
                          : isPickTarget
                            ? 'outline-2 outline-[#F5C563] hover:-translate-y-0.5'
                            : isUnwired || isUnused
                              ? 'border-amber-400/80 opacity-85 hover:-translate-y-0.5'
                              : 'hover:-translate-y-0.5 hover:brightness-108'
                    }`}
                  >
                    {/* Brass Chamber Bore Header */}
                    <div className="short:absolute short:top-0.5 short:left-0.5 short:z-10 flex items-center justify-between gap-1 text-[10px] font-mono-tabular leading-none">
                      <span className="px-1 py-0.5 rounded bg-[#181009]/85 text-[#E8C782] font-bold">
                        {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        {castPlan.doubledSlotIndex === idx && (
                          <span
                            title="Lone Wolf: applies half again"
                            className="px-1 py-0.5 rounded bg-[#F59E0B] text-[#1D1104] font-black leading-none"
                          >
                            ×1.5
                          </span>
                        )}
                        {collarsAt(barrel, idx).length > 0 && (
                          <span
                            title={`${collarsAt(barrel, idx).join(', ')} fitted on this chamber`}
                            className="px-1 py-0.5 rounded border border-[#FDE047] bg-[#B45309] text-[#FEF9C3] font-black leading-none"
                          >
                            ★
                          </span>
                        )}
                        {item?.upgraded && (
                          <span className="px-1 py-0.5 rounded bg-[#F5C563] text-[#1D1104] font-black leading-none">
                            +
                          </span>
                        )}
                        {!item?.upgraded && enchant && (
                          <Sparkles className="w-3 h-3 text-emerald-300" />
                        )}
                      </div>
                    </div>

                    {/* Recessed Bore Content */}
                    {item ? (
                      <div
                        key={`${item.uid}-${item.upgraded}`}
                        className={`wh-chamber-bore rounded-lg px-1 sm:px-1.5 short:px-1 py-1 mt-1 short:mt-0.5 flex-1 flex items-center gap-1 sm:gap-1.5 short:gap-1 min-w-0 ${landClass}`}
                      >
                        <ModuleIcon id={item.archetypeId} className="w-5 h-5 sm:w-6 sm:h-6 short:w-5 short:h-5" />
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-[10.5px] sm:text-[11.5px] short:text-[10.5px] font-bold leading-[1.15] line-clamp-2"
                            style={{ color: KIND_ACCENT[item.kind] }}
                          >
                            {item.name.replace(/\s*\+$/, '')}
                          </div>
                          {enchant && (
                            <div className="text-[9.5px] font-bold text-emerald-300 truncate">
                              {enchant.shortTag}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="wh-chamber-bore rounded-lg flex-1 mt-1 flex items-center justify-center text-[10px] font-mono-tabular text-[#8C7654]">
                        Empty
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
                  </div>
                </div>
              </Fragment>
            ))}
          </div>

          {/* Brass Vertical Divider */}
          <div className="flex flex-col items-center justify-center py-2 shrink-0">
            <div className="w-[2px] h-full min-h-[44px] bg-gradient-to-b from-transparent via-[#B88735]/75 to-transparent" />
          </div>

          {/* 2-Slot Stitched Leather Wing Reserve Pouches */}
          <div className="shrink-0 flex items-stretch gap-1.5 sm:gap-2 pt-1.5 sm:pt-3.5 short:pt-1">
            {Array.from({ length: barrel.reserveCapacity }).map((_, resIdx) => {
              const item = barrel.reserve[resIdx] ?? null;
              const isSelected =
                selected?.location === 'reserve' && selected.index === resIdx;
              const isPickTarget = Boolean(
                item && modulePick?.canPick(item, 'reserve', resIdx)
              );

              return (
                <div key={resIdx} className="relative shrink-0">
                  <button
                    type="button"
                    {...dragProps({ location: 'reserve', index: resIdx }, Boolean(item))}
                    onClick={() => handleReserveClick(resIdx)}
                    onMouseEnter={() => item && setHoveredModule({ item })}
                    onMouseLeave={() => setHoveredModule(null)}
                    onFocus={() => item && setHoveredModule({ item })}
                    onBlur={() => setHoveredModule(null)}
                    className={`wh-leather-pouch relative w-[100px] ${chamberWidth} h-[72px] sm:h-[84px] short:h-[54px] short:w-[104px] rounded-xl p-1 sm:p-1.5 flex flex-col justify-between text-left transition-transform cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#FDE047] -translate-y-1'
                        : isPickTarget
                          ? 'outline-2 outline-[#F5C563]'
                          : 'hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="wh-leather-stitch rounded-lg w-full h-full px-1.5 py-1 flex flex-col justify-between">
                      <div className="short:hidden flex items-center justify-between text-[9.5px] font-mono-tabular text-[#E8CCA0]">
                        <span>Pouch {resIdx + 1}</span>
                        {item?.upgraded && (
                          <span className="text-[#FDE047] font-black">+</span>
                        )}
                      </div>

                      {item ? (
                        <div
                          key={`${item.uid}-${item.upgraded}`}
                          className={`flex-1 flex items-center gap-1 min-w-0 ${landClass}`}
                        >
                          <ModuleIcon id={item.archetypeId} className="w-5 h-5" />
                          <span
                            className="text-[10.5px] sm:text-[11.5px] short:text-[10.5px] font-bold leading-[1.15] line-clamp-2"
                            style={{ color: KIND_ACCENT[item.kind] }}
                          >
                            {item.name.replace(/\s*\+$/, '')}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[10px] font-mono-tabular text-[#B69469]/80 text-center pb-1">
                          Reserve
                        </div>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
