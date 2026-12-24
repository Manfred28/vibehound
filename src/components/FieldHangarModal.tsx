import { ArrowUpCircle, Heart, Sparkles } from 'lucide-react';
import { useState } from 'react';
import barnabyMechanicUrl from '../assets/images/hangar_barnaby_mechanic_1796735333085.jpg';
import hangarWorkshopBg from '../assets/images/hangar_workshop_backdrop_1796735331921.jpg';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getRelicHangarRepairFraction } from '../game/relics/relicHooks';
import type {
  CastPlan,
  FieldTuneUp,
  FlatDefenseProfile,
  RunState,
} from '../game/types';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { BrassCornerRivets, CrimsonRibbonBanner } from './TactileChrome';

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

  const repairFraction = getRelicHangarRepairFraction(run.relicIds);
  const repairPct = Math.round(repairFraction * 100);
  const repairAmount = Math.round(defenseProfile.maxHull * repairFraction);
  const hasFieldCanteen = run.relicIds.includes('field_canteen');
  const hasUpgradeableModule =
    run.barrel.slots.some((m) => m && !m.upgraded) ||
    run.barrel.reserve.some((m) => !m.upgraded);
  const hasAceMechanic = run.relicIds.includes('ace_mechanic');

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#160E07] text-[#FAF2E2] select-none overflow-hidden">
      {/* Painted Hangar Workshop Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={hangarWorkshopBg}
          alt="Warmly lit 1930s aircraft field repair workshop"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(18, 11, 5, 0.72) 0%, rgba(18, 11, 5, 0.56) 45%, rgba(12, 7, 3, 0.86) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-3 sm:py-5 wh-safe-top">
        <div className="max-w-[1000px] mx-auto space-y-4 sm:space-y-6">
          {/* Header with Barnaby Mechanic Medallion & Ribbon */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full p-[3px] shrink-0 bg-gradient-to-b from-[#FCE29A] via-[#C38C30] to-[#5E3A0B] shadow-lg">
                <img
                  src={barnabyMechanicUrl}
                  alt="Barnaby in mechanic goggles"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <CrimsonRibbonBanner
                  kicker={`Act ${run.act} Field Hangar`}
                  title="Choose One Field Service"
                />
              </div>
            </div>

            <div className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2A1416]/90 border border-rose-400/65 text-xs font-mono-tabular font-bold text-rose-200">
              <Heart className="w-3.5 h-3.5" />
              <span>
                Hull {run.hull}/{defenseProfile.maxHull}
              </span>
            </div>
          </div>

          {mode === 'menu' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Service 1: Repair 40% Hull */}
              <button
                type="button"
                onClick={onRepairHull}
                className="wh-parchment-card wh-parchment-card-interactive relative text-left rounded-2xl p-5 cursor-pointer space-y-3"
              >
                <BrassCornerRivets inset="inset-2" />
                <div className="w-12 h-12 rounded-full bg-[#19543D] border-2 border-[#E5C375] flex items-center justify-center shadow-md">
                  <Heart className="w-6 h-6 text-emerald-200" />
                </div>
                <div className="font-display text-xl font-bold text-[#221408]">
                  Patch Airframe
                </div>
                <p className="text-xs sm:text-[13px] text-[#2F1B0B] leading-relaxed font-medium">
                  Restore <strong className="text-[#14583D]">+{repairAmount} Hull</strong> ({repairPct}% of Max Hull) and return to the sky chart.
                  {hasFieldCanteen && (
                    <span className="block mt-1 text-[#14583D] font-bold">
                      Field Canteen Relic: +15% bonus repair active.
                    </span>
                  )}
                </p>
              </button>

              {/* Service 2: Upgrade any Base Module to + */}
              <button
                type="button"
                disabled={!hasUpgradeableModule}
                onClick={() => setMode('upgrade')}
                className={`wh-parchment-card relative text-left rounded-2xl p-5 space-y-3 ${
                  hasUpgradeableModule
                    ? 'wh-parchment-card-interactive cursor-pointer'
                    : 'opacity-55 cursor-not-allowed'
                }`}
              >
                <BrassCornerRivets inset="inset-2" />
                <div className="w-12 h-12 rounded-full bg-[#8B5E14] border-2 border-[#FCE19D] flex items-center justify-center shadow-md">
                  <ArrowUpCircle className="w-6 h-6 text-[#FFF4CC]" />
                </div>
                <div className="font-display text-xl font-bold text-[#221408]">
                  Tune Module to +
                </div>
                <p className="text-xs sm:text-[13px] text-[#2F1B0B] leading-relaxed font-medium">
                  Upgrade any Base module in your barrel or leather reserve pouch to its <strong className="text-[#8B4C06]">+</strong> version.
                  {hasAceMechanic && (
                    <span className="block mt-1 text-[#14583D] font-bold">
                      Ace Mechanic Relic: also heals +15 Hull.
                    </span>
                  )}
                </p>
              </button>

              {/* Service 3: Pick a Field Tune-Up */}
              <button
                type="button"
                onClick={() => setMode('tuneup')}
                className="wh-parchment-card wh-parchment-card-interactive relative text-left rounded-2xl p-5 cursor-pointer space-y-3"
              >
                <BrassCornerRivets inset="inset-2" />
                <div className="w-12 h-12 rounded-full bg-[#1C4A74] border-2 border-[#E5C375] flex items-center justify-center shadow-md">
                  <Sparkles className="w-6 h-6 text-sky-200" />
                </div>
                <div className="font-display text-xl font-bold text-[#221408]">
                  Install Field Tune-Up
                </div>
                <p className="text-xs sm:text-[13px] text-[#2F1B0B] leading-relaxed font-medium">
                  Pick 1 of 3 chamber enchantments or airframe tweaks to sharpen your barrel or Barrel-Roll.
                </p>
              </button>
            </div>
          )}

          {mode === 'upgrade' && (
            <div className="wh-walnut-panel relative rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <BrassCornerRivets inset="inset-1.5" />
              <div className="space-y-1">
                <div className="font-display text-lg font-bold text-[#FCE09B]">
                  Select a Base Module in the Brass Rack Below to Tune to +
                </div>
                <p className="text-xs text-[#E5D3B3]">
                  Highlighted brass chambers and leather reserve pouches are ready for immediate + calibration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="wh-btn-steel min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Back to Services
              </button>
            </div>
          )}

          {mode === 'tuneup' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="text-sm text-[#FFF6E0] font-medium drop-shadow">
                  {pendingEnchant
                    ? `Click a brass chamber below to install ${pendingEnchant.name}.`
                    : 'Choose 1 Field Tune-Up blueprint to install:'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEnchant(null);
                    setMode('menu');
                  }}
                  className="wh-btn-steel min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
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
                      className={`wh-blueprint-sheet relative text-left rounded-xl p-4 transition-transform cursor-pointer space-y-2 hover:-translate-y-1 ${
                        isArmed
                          ? 'ring-2 ring-[#FDE047] brightness-115'
                          : 'hover:ring-2 hover:ring-sky-300/80'
                      }`}
                    >
                      <BrassCornerRivets inset="inset-1.5" />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-white">
                          {tu.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular font-bold text-sky-200">
                          {tu.shortTag}
                        </span>
                      </div>
                      <p className="text-xs text-sky-100/90 leading-relaxed">
                        {tu.description}
                      </p>
                      <div className="pt-2 border-t border-sky-200/20 text-[11px] font-mono-tabular text-sky-200/80">
                        {tu.kind === 'slot_enchant'
                          ? 'Chamber Enchantment · Click target slot below'
                          : 'Airframe Tweak · Installed immediately'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end pt-1 pb-2">
            <button
              type="button"
              onClick={onLeave}
              className="wh-btn-steel w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Skip Hangar &amp; Continue
            </button>
          </div>
        </div>
      </div>

      <div className="relative z-20">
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
    </div>
  );
}
