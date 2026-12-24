import { ArrowRight, Check, FastForward, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { findFusionTarget } from '../game/ordnance/draftPool';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type {
  CastPlan,
  FieldTuneUp,
  NodeRewardState,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { ItemTypeIcon } from './ItemTypeIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';

interface NodeRewardModalProps {
  run: RunState;
  reward: NodeRewardState;
  castPlan: CastPlan;
  chainReadout: ChainReadoutSummary;
  onDraftModule: (uid: string) => 'fused' | 'slotted' | 'reserved' | 'full';
  onSkipModule: () => void;
  onClaimRelic: () => void;
  onPickTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  onContinue: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
}

export function NodeRewardModal({
  run,
  reward,
  castPlan,
  chainReadout,
  onDraftModule,
  onSkipModule,
  onClaimRelic,
  onPickTuneUp,
  onContinue,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
}: NodeRewardModalProps) {
  const [fullNotice, setFullNotice] = useState(false);
  const [pendingSlotEnchant, setPendingSlotEnchant] = useState<FieldTuneUp | null>(
    null
  );

  const allResolved =
    reward.modulePicked && reward.relicClaimed && reward.tuneUpPicked;

  const handleModuleClick = (uid: string) => {
    const res = onDraftModule(uid);
    if (res === 'full') {
      setFullNotice(true);
    } else {
      setFullNotice(false);
    }
  };

  const handleTuneUpClick = (tu: FieldTuneUp) => {
    if (tu.kind === 'slot_enchant') {
      setPendingSlotEnchant(tu);
      return;
    }
    onPickTuneUp(tu);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#080D18]/96 text-[#FAF2E2] select-none">
      {/* Scrollable Reward Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-[960px] mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#D4A048]/35">
            <div>
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-emerald-300">
                Airspace Cleared · Act {run.act}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2]">
                Sortie Spoils &amp; Draft
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono-tabular">
              <span className="inline-flex items-center gap-1.5 text-[#F5C563] font-bold">
                <BrassScripIcon className="w-4 h-4" />
                <span>+{reward.scripEarned} Brass Scrip</span>
              </span>
              {reward.hullRecovered > 0 && (
                <span className="text-emerald-300 font-semibold">
                  +{reward.hullRecovered} Hull Recovered
                </span>
              )}
            </div>
          </div>

          {/* Elite Relic Reward */}
          {reward.relicChoice && (
            <section className="rounded-xl bg-[#131B2B] border border-[#D4A048]/50 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                  Ace Squadron Relic Cache
                </div>
                <div
                  className="font-display text-lg font-bold"
                  style={{ color: reward.relicChoice.accentColor }}
                >
                  {reward.relicChoice.name}
                </div>
                <p className="text-xs text-[#DCE3EE] leading-relaxed">
                  {reward.relicChoice.summary}
                </p>
              </div>
              <button
                type="button"
                disabled={reward.relicClaimed}
                onClick={onClaimRelic}
                className={`min-h-[42px] px-5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shrink-0 ${
                  reward.relicClaimed
                    ? 'bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 cursor-default'
                    : 'wh-btn-brass cursor-pointer'
                }`}
              >
                {reward.relicClaimed ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Relic Claimed</span>
                  </>
                ) : (
                  <span>Claim Relic</span>
                )}
              </button>
            </section>
          )}

          {/* Sky Event Field Tune-Up Choice */}
          {reward.tuneUpChoices.length > 0 && !reward.tuneUpPicked && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-sky-200 inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-300" />
                  <span>Sky Event Reward · Pick 1 Field Tune-Up</span>
                </h3>
                {pendingSlotEnchant && (
                  <span className="text-xs font-mono-tabular text-[#F5C563]">
                    Click a barrel slot below to apply {pendingSlotEnchant.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {reward.tuneUpChoices.map((tu) => {
                  const isArmed = pendingSlotEnchant?.id === tu.id;
                  return (
                    <button
                      key={tu.id}
                      type="button"
                      onClick={() => handleTuneUpClick(tu)}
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
                          ? 'Slot Enchantment · Pick target slot below'
                          : 'Airframe Tweak · Applied immediately'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 1-of-3 Ordnance Module Draft */}
          {reward.moduleChoices.length > 0 && !reward.modulePicked && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#FAF2E2]">
                  Draft 1 Ordnance Module
                </h3>
                <button
                  type="button"
                  onClick={onSkipModule}
                  className="wh-btn-steel min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5 text-[#F5C563]" />
                  <span>Skip for +{reward.skipScripBonus} Brass Scrip</span>
                </button>
              </div>

              {fullNotice && (
                <div className="rounded-lg bg-[#27151B] border border-rose-500/60 px-3.5 py-2 text-xs text-rose-200">
                  Your barrel and Wing Reserve are full. Jettison a module in the dock below or skip for Brass Scrip.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reward.moduleChoices.map((mod) => {
                  const fusion = findFusionTarget(run.barrel, mod.archetypeId);
                  const bp = MODULE_BLUEPRINTS[mod.archetypeId];
                  return (
                    <button
                      key={mod.uid}
                      type="button"
                      onClick={() => handleModuleClick(mod.uid)}
                      className="text-left rounded-xl bg-[#121928] hover:bg-[#192338] border border-[#2F3D56] hover:border-[#F5C563] p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <ItemTypeIcon type={mod.kind} className="w-4 h-4" />
                            <span className="font-display text-base font-bold text-[#FAF2E2]">
                              {mod.name}
                              {fusion ? '+' : ''}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono-tabular uppercase text-[#9AA5B8]">
                            {mod.kind}
                          </span>
                        </div>

                        {fusion && (
                          <div className="text-xs font-semibold text-[#FDE047]">
                            Duplicate Fusion · Upgrades your {mod.name} to +
                          </div>
                        )}

                        <p className="text-xs text-[#DCE3EE] leading-relaxed">
                          {fusion ? bp.upgradedSummary : mod.summary}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#222D40] text-[11px] font-mono-tabular text-[#9AA5B8]">
                        {fusion
                          ? `Fuses in ${fusion.location === 'slot' ? `Slot ${fusion.index + 1}` : `Reserve ${fusion.index + 1}`}`
                          : `Upgraded +: ${bp.upgradedSummary}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Continue Action */}
          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              onClick={onContinue}
              className={`min-h-[46px] px-7 py-2.5 rounded-lg font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer ${
                allResolved ? 'wh-btn-brass' : 'wh-btn-steel'
              }`}
            >
              <span>
                {allResolved ? 'Return to Sky Chart' : 'Leave Remaining Spoils'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Pinned Barrel Dock for instant rewiring & slot enchantment targeting */}
      <PinnedBarrelDock
        barrel={run.barrel}
        castPlan={castPlan}
        chainReadout={chainReadout}
        onSwapSlots={onSwapSlots}
        onMoveSlotToReserve={onMoveSlotToReserve}
        onSwapSlotWithReserve={onSwapSlotWithReserve}
        onDiscardReserve={onDiscardReserve}
        onDiscardSlot={onDiscardSlot}
        highlightSlotsForEnchant={Boolean(pendingSlotEnchant)}
        onSelectSlotForEnchant={(slotIdx) => {
          if (pendingSlotEnchant) {
            onPickTuneUp(pendingSlotEnchant, slotIdx);
            setPendingSlotEnchant(null);
          }
        }}
      />
    </div>
  );
}
