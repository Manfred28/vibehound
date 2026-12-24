import { AlertTriangle, ArrowLeftRight, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { BarrelState, CastPlan, ModuleItem } from '../game/types';
import { AIRFRAME_RETROFITS } from '../game/upgrades/airframeRetrofits';
import { ItemTypeIcon } from './ItemTypeIcon';

interface PinnedBarrelDockProps {
  barrel: BarrelState;
  castPlan: CastPlan;
  chainReadout: ChainReadoutSummary;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
  /** Optional interactive slot-picking mode (used when applying a Slot Enchantment). */
  highlightSlotsForEnchant?: boolean;
  onSelectSlotForEnchant?: (slotIdx: number) => void;
  /** Optional upgrade-picking mode (used in Field Hangar Upgrade action). */
  upgradePickMode?: boolean;
  onPickModuleToUpgrade?: (location: 'slot' | 'reserve', index: number) => void;
}

type Selection =
  | { location: 'slot'; index: number }
  | { location: 'reserve'; index: number }
  | null;

const KIND_COLOR: Record<ModuleItem['kind'], string> = {
  projectile: 'text-orange-300',
  modifier: 'text-slate-200',
  multicast: 'text-emerald-300',
  trigger: 'text-sky-300',
};

export function PinnedBarrelDock({
  barrel,
  castPlan,
  chainReadout,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
  highlightSlotsForEnchant = false,
  onSelectSlotForEnchant,
  upgradePickMode = false,
  onPickModuleToUpgrade,
}: PinnedBarrelDockProps) {
  const [selected, setSelected] = useState<Selection>(null);
  const [hoveredModule, setHoveredModule] = useState<{
    item: ModuleItem;
    slotIdx?: number;
  } | null>(null);

  const unusedSet = new Set(castPlan.unusedSlotIndices);
  const unwiredSet = new Set(castPlan.unwiredTriggerIndices);

  const handleSlotClick = (slotIdx: number) => {
    if (highlightSlotsForEnchant && onSelectSlotForEnchant) {
      onSelectSlotForEnchant(slotIdx);
      return;
    }
    const item = barrel.slots[slotIdx];
    if (upgradePickMode && onPickModuleToUpgrade) {
      if (item && !item.upgraded) {
        onPickModuleToUpgrade('slot', slotIdx);
      }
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
        onSwapSlots(selected.index, slotIdx);
        setSelected(null);
      }
      return;
    }

    // Reserve -> Barrel slot
    onSwapSlotWithReserve(slotIdx, selected.index);
    setSelected(null);
  };

  const handleReserveClick = (resIdx: number) => {
    const item = barrel.reserve[resIdx];
    if (upgradePickMode && onPickModuleToUpgrade) {
      if (item && !item.upgraded) {
        onPickModuleToUpgrade('reserve', resIdx);
      }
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

    // Slot -> Reserve
    if (item) {
      onSwapSlotWithReserve(selected.index, resIdx);
    } else {
      onMoveSlotToReserve(selected.index);
    }
    setSelected(null);
  };

  const handleMoveSelectedToEmptyReserve = () => {
    if (selected?.location === 'slot') {
      onMoveSlotToReserve(selected.index);
      setSelected(null);
    }
  };

  const handleDiscardSelected = () => {
    if (!selected) return;
    if (selected.location === 'slot') {
      onDiscardSlot(selected.index);
    } else {
      onDiscardReserve(selected.index);
    }
    setSelected(null);
  };

  const hoveredBp = hoveredModule
    ? MODULE_BLUEPRINTS[hoveredModule.item.archetypeId]
    : null;

  return (
    <section
      aria-label="Ordnance Barrel Dock"
      className="w-full bg-[#0E1420]/96 border-t border-[#D4A048]/40 px-4 sm:px-6 py-3 shrink-0"
    >
      <div className="max-w-[1160px] mx-auto space-y-2.5">
        {/* Top Plain-Language Readout Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="font-display font-bold text-[#F5C563] uppercase tracking-wider text-[11px] shrink-0">
              Ordnance Barrel ({barrel.slotCount} Slots)
            </span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#FAF2E2] font-medium truncate">
              {chainReadout.headline}
            </span>
            {barrel.retrofits.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="text-violet-300 font-mono-tabular">
                  {barrel.retrofits
                    .map((id) => AIRFRAME_RETROFITS[id].name)
                    .join(' · ')}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[#9AA5B8] shrink-0">
            {highlightSlotsForEnchant ? (
              <span className="text-amber-300 font-semibold">
                Click any barrel slot to apply enchantment
              </span>
            ) : upgradePickMode ? (
              <span className="text-emerald-300 font-semibold">
                Click any Base module to upgrade to +
              </span>
            ) : selected ? (
              <span className="inline-flex items-center gap-2">
                <span className="text-[#F5C563] inline-flex items-center gap-1">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Click another slot to swap</span>
                </span>
                <button
                  type="button"
                  onClick={handleDiscardSelected}
                  className="text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Jettison</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <span>
                Est. Output{' '}
                <strong className="text-[#F5C563]">{castPlan.estimatedDps}</strong>/s · Click slots to reorder
              </span>
            )}
          </div>
        </div>

        {/* Barrel Slots (Left-to-Right Chain) + 2-Slot Wing Reserve */}
        <div className="flex flex-wrap items-stretch gap-3">
          {/* Active Barrel Row */}
          <div className="flex items-stretch gap-1.5 flex-wrap flex-1 min-w-[280px]">
            {Array.from({ length: barrel.slotCount }).map((_, idx) => {
              const mod = barrel.slots[idx] ?? null;
              const enchant = barrel.enchantments[idx];
              const isSelected =
                selected?.location === 'slot' && selected.index === idx;
              const hasWarning = unusedSet.has(idx) || unwiredSet.has(idx);
              const isUpgradeable = upgradePickMode && Boolean(mod && !mod.upgraded);

              return (
                <button
                  key={`slot-${idx}`}
                  type="button"
                  onClick={() => handleSlotClick(idx)}
                  onMouseEnter={() =>
                    mod ? setHoveredModule({ item: mod, slotIdx: idx }) : setHoveredModule(null)
                  }
                  onMouseLeave={() => setHoveredModule(null)}
                  className={`relative min-w-[106px] flex-1 max-w-[144px] text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                    highlightSlotsForEnchant
                      ? 'bg-[#1F1A11] border-[#F5C563] hover:bg-[#2A2215]'
                      : isUpgradeable
                        ? 'bg-[#10241D] border-emerald-400 hover:bg-[#153127]'
                        : isSelected
                          ? 'bg-[#261D10] border-[#F5C563] ring-1 ring-[#F5C563]'
                          : hasWarning
                            ? 'bg-[#211218] border-amber-400/75 hover:border-amber-300'
                            : mod
                              ? 'bg-[#141B29] border-[#334155] hover:border-[#D4A048]/80'
                              : 'bg-[#0B1019] border-dashed border-[#2A3548] hover:border-[#64748B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular mb-1">
                    <span className="text-[#8A97AB]">S{idx + 1}</span>
                    {mod && (
                      <span
                        className={`font-bold ${
                          mod.upgraded ? 'text-[#FDE047]' : KIND_COLOR[mod.kind]
                        }`}
                      >
                        {mod.upgraded ? '+' : mod.kind.slice(0, 4).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {mod ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ItemTypeIcon type={mod.kind} className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-semibold text-[#FAF2E2] truncate">
                        {mod.name}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#5B687C] italic">Empty</div>
                  )}

                  {enchant && (
                    <div
                      className="mt-1 text-[10px] font-mono-tabular font-semibold truncate flex items-center gap-1"
                      style={{ color: enchant.accentColor }}
                    >
                      <Sparkles className="w-2.5 h-2.5 shrink-0" />
                      <span>{enchant.shortTag}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* 2-Slot Wing Reserve */}
          <div className="flex items-stretch gap-1.5 pl-3 border-l border-[#2B364A]">
            <div className="flex flex-col justify-center text-[10px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8] pr-1">
              <span>Wing</span>
              <span>Reserve</span>
            </div>
            {Array.from({ length: barrel.reserveCapacity }).map((_, resIdx) => {
              const mod = barrel.reserve[resIdx] ?? null;
              const isSelected =
                selected?.location === 'reserve' && selected.index === resIdx;
              const isUpgradeable = upgradePickMode && Boolean(mod && !mod.upgraded);

              return (
                <button
                  key={`res-${resIdx}`}
                  type="button"
                  onClick={() =>
                    mod ? handleReserveClick(resIdx) : handleMoveSelectedToEmptyReserve()
                  }
                  onMouseEnter={() =>
                    mod ? setHoveredModule({ item: mod }) : setHoveredModule(null)
                  }
                  onMouseLeave={() => setHoveredModule(null)}
                  className={`min-w-[104px] max-w-[132px] text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                    isUpgradeable
                      ? 'bg-[#10241D] border-emerald-400 hover:bg-[#153127]'
                      : isSelected
                        ? 'bg-[#261D10] border-[#F5C563] ring-1 ring-[#F5C563]'
                        : mod
                          ? 'bg-[#121826] border-[#334155] hover:border-[#D4A048]/80'
                          : 'bg-[#090D16] border-dashed border-[#243043] hover:border-[#64748B]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular mb-1">
                    <span className="text-[#78869C]">R{resIdx + 1}</span>
                    {mod?.upgraded && (
                      <span className="text-[#FDE047] font-bold">+</span>
                    )}
                  </div>
                  {mod ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ItemTypeIcon type={mod.kind} className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-medium text-[#E2E8F0] truncate">
                        {mod.name}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#516075] italic">
                      {selected?.location === 'slot' ? 'Park here' : 'Spare'}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hover Inspector OR Chain Warnings */}
        {(hoveredModule || chainReadout.warnings.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs border-t border-[#1F293B]">
            {hoveredModule && hoveredBp ? (
              <div className="text-[#E2E8F0]">
                <strong className="text-[#FAF2E2]">
                  {hoveredModule.item.name}
                  {hoveredModule.item.upgraded ? '+' : ''}
                </strong>{' '}
                <span className="text-[#9AA5B8]">
                  · {hoveredModule.item.summary}
                </span>
                {!hoveredModule.item.upgraded && (
                  <span className="text-[#F5C563]/85 ml-2">
                    (+ Upgrade: {hoveredBp.upgradedSummary})
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-amber-300">
                {chainReadout.warnings.slice(0, 2).map((w, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{w}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
