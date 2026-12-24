import { ArrowUpCircle, Heart, Sparkles, Wrench } from 'lucide-react';
import { useState } from 'react';
import type { ChainReadoutSummary } from '../game/chainReadout';
import type {
  CastPlan,
  FieldTuneUp,
  FlatDefenseProfile,
  RunState,
} from '../game/types';
import { PinnedBarrelDock } from './PinnedBarrelDock';

interface FieldHangarModalProps {
  run: RunState;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  onRepairHull: () => void;
  onUpgradeModule: (location: 'slot' | 'reserve', index: number) => void;
  onApplyTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  onLeave: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
}

export function FieldHangarModal({
  run,
  castPlan,
  defenseProfile,
  chainReadout,
  onRepairHull,
  onUpgradeModule,
  onApplyTuneUp,
  onLeave,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
}: FieldHangarModalProps) {
  const [mode, setMode] = useState<'menu' | 'upgrade' | 'tuneup'>('menu');
  const [pendingEnchant, setPendingEnchant] = useState<FieldTuneUp | null>(null);

  const repairAmount = Math.round(defenseProfile.maxHull * 0.4);
  const hasUpgradeableModule =
    run.barrel.slots.some((m) => m && !m.upgraded) ||
    run.barrel.reserve.some((m) => !m.upgraded);
  const hasAceMechanic = run.relicIds.includes('ace_mechanic');

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0A1019]/97 text-[#FAF2E2] select-none">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-[920px] mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-emerald-500/35">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider text-emerald-300">
                <Wrench className="w-4 h-4" />
                <span>Field Hangar · Act {run.act}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2]">
                Choose One Field Service
              </h2>
            </div>

            <div className="text-xs font-mono-tabular text-rose-300 font-semibold">
              Hull {run.hull}/{defenseProfile.maxHull}
            </div>
          </div>

          {mode === 'menu' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Service 1: Repair 40% Hull */}
              <button
                type="button"
                onClick={onRepairHull}
                className="text-left rounded-xl bg-[#10201C] hover:bg-[#152C26] border border-emerald-500/45 hover:border-emerald-300 p-5 transition-colors cursor-pointer space-y-3"
              >
                <Heart className="w-6 h-6 text-emerald-300" />
                <div className="font-display text-lg font-bold text-[#FAF2E2]">
                  Patch Airframe
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Restore <strong className="text-emerald-300">+{repairAmount} Hull</strong> (40% of Max Hull) and return to the sky chart.
                </p>
              </button>

              {/* Service 2: Upgrade any Base Module to + */}
              <button
                type="button"
                disabled={!hasUpgradeableModule}
                onClick={() => setMode('upgrade')}
                className={`text-left rounded-xl border p-5 transition-colors space-y-3 ${
                  hasUpgradeableModule
                    ? 'bg-[#1B1810] hover:bg-[#262115] border-[#D4A048]/55 hover:border-[#F5C563] cursor-pointer'
                    : 'bg-[#101520] border-[#232D40] opacity-55 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-6 h-6 text-[#F5C563]" />
                <div className="font-display text-lg font-bold text-[#FAF2E2]">
                  Tune Module to +
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Upgrade any Base module in your barrel or reserve to its <strong className="text-[#FDE047]">+</strong> version.
                  {hasAceMechanic && (
                    <span className="block mt-1 text-emerald-300">
                      Ace Mechanic Relic: also heals +15 Hull.
                    </span>
                  )}
                </p>
              </button>

              {/* Service 3: Pick a Field Tune-Up */}
              <button
                type="button"
                onClick={() => setMode('tuneup')}
                className="text-left rounded-xl bg-[#101C2C] hover:bg-[#16273D] border border-sky-500/45 hover:border-sky-300 p-5 transition-colors cursor-pointer space-y-3"
              >
                <Sparkles className="w-6 h-6 text-sky-300" />
                <div className="font-display text-lg font-bold text-[#FAF2E2]">
                  Install Field Tune-Up
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Pick 1 of 3 slot enchantments or airframe tweaks to sharpen your barrel or Barrel-Roll.
                </p>
              </button>
            </div>
          )}

          {mode === 'upgrade' && (
            <div className="rounded-xl bg-[#161A26] border border-emerald-400/50 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-display text-lg font-bold text-emerald-300">
                  Select a Base Module Below to Upgrade to +
                </div>
                <p className="text-xs text-[#CBD5E1]">
                  Highlighted green slots and reserve modules are eligible for immediate + tuning.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="wh-btn-steel min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Back to Hangar Options
              </button>
            </div>
          )}

          {mode === 'tuneup' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-[#CBD5E1]">
                  {pendingEnchant
                    ? `Click a barrel slot below to enchant with ${pendingEnchant.name}.`
                    : 'Choose 1 Field Tune-Up to install:'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEnchant(null);
                    setMode('menu');
                  }}
                  className="wh-btn-steel min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Back
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {run.hangarTuneUpChoices.map((tu) => {
                  const isArmed = pendingEnchant?.id === tu.id;
                  return (
                    <button
                      key={tu.id}
                      type="button"
                      onClick={() => {
                        if (tu.kind === 'slot_enchant') {
                          setPendingEnchant(tu);
                        } else {
                          onApplyTuneUp(tu);
                        }
                      }}
                      className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-2 ${
                        isArmed
                          ? 'bg-[#261D10] border-[#F5C563] ring-1 ring-[#F5C563]'
                          : 'bg-[#121A2A] border-[#2C3B54] hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-display text-base font-bold"
                          style={{ color: tu.accentColor }}
                        >
                          {tu.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-[#CBD5E1]">
                          {tu.shortTag}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">
                        {tu.description}
                      </p>
                      <div className="text-[11px] font-mono-tabular text-[#8A97AB]">
                        {tu.kind === 'slot_enchant'
                          ? 'Slot Enchantment · Click target slot below'
                          : 'Airframe Tweak · Applied immediately'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              onClick={onLeave}
              className="text-xs text-[#9AA5B8] hover:text-[#FAF2E2] cursor-pointer"
            >
              Skip Hangar &amp; Continue
            </button>
          </div>
        </div>
      </div>

      <PinnedBarrelDock
        barrel={run.barrel}
        castPlan={castPlan}
        chainReadout={chainReadout}
        onSwapSlots={onSwapSlots}
        onMoveSlotToReserve={onMoveSlotToReserve}
        onSwapSlotWithReserve={onSwapSlotWithReserve}
        onDiscardReserve={onDiscardReserve}
        onDiscardSlot={onDiscardSlot}
        upgradePickMode={mode === 'upgrade'}
        onPickModuleToUpgrade={(loc, idx) => onUpgradeModule(loc, idx)}
        highlightSlotsForEnchant={Boolean(pendingEnchant)}
        onSelectSlotForEnchant={(slotIdx) => {
          if (pendingEnchant) {
            onApplyTuneUp(pendingEnchant, slotIdx);
            setPendingEnchant(null);
          }
        }}
      />
    </div>
  );
}
