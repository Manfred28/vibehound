import { ArrowRight, Check, FastForward, Sparkles } from 'lucide-react';
import { useState } from 'react';
import workbenchBg from '../assets/images/ui_bg_workbench_spoils_1798115711013.jpg';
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
import {
  BrassCornerRivets,
  CrimsonRibbonBanner,
  WaxSealStamp,
} from './TactileChrome';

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
    <div className="fixed inset-0 z-30 flex flex-col bg-[#160E08] text-[#FAF2E2] select-none overflow-hidden">
      {/* Painted Hangar Workbench Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={workbenchBg}
          alt="Twilight aircraft hangar workbench lit by an overhead brass tungsten lamp"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 38%, rgba(20, 12, 6, 0.36) 0%, rgba(12, 7, 3, 0.78) 100%)',
          }}
        />
      </div>

      {/* Scrollable Workbench Spoils Stage */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-3 sm:py-5 wh-safe-top">
        <div className="max-w-[1040px] mx-auto space-y-4 sm:space-y-5">
          {/* Painted Crimson & Brass Ribbon Header */}
          <CrimsonRibbonBanner
            kicker={`Act ${run.act}`}
            title="Airspace Cleared"
            rightContent={
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#24160B]/88 border border-[#D4A048]/70 text-[#F7CE70] font-bold">
                  <BrassScripIcon className="w-4 h-4" />
                  <span>+{reward.scripEarned} Brass Scrip</span>
                </span>
                {reward.hullRecovered > 0 && (
                  <span className="px-3 py-1 rounded-full bg-[#13291E]/88 border border-emerald-400/60 text-emerald-200 font-bold">
                    +{reward.hullRecovered} Hull Repaired
                  </span>
                )}
              </>
            }
          />

          {/* Ace Elite Relic Brass Chest Plaque */}
          {reward.relicChoice && (
            <section className="wh-walnut-panel relative rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <BrassCornerRivets inset="inset-1.5" />
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className="w-12 h-12 rounded-full shrink-0 flex items-center justify-center border-2 border-[#FCE19D] shadow-lg"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${reward.relicChoice.accentColor}, #2B180A 90%)`,
                  }}
                >
                  <Sparkles className="w-5 h-5 text-[#FFF8E6]" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-mono-tabular uppercase tracking-wider font-bold text-[#F5CB72]">
                    Ace Squadron Relic Cache
                  </div>
                  <div className="font-display text-lg font-bold text-[#FFF7E4]">
                    {reward.relicChoice.name}
                  </div>
                  <p className="text-xs text-[#E5D3B3] leading-snug">
                    {reward.relicChoice.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={reward.relicClaimed}
                onClick={onClaimRelic}
                className={`min-h-[42px] px-5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shrink-0 ${
                  reward.relicClaimed
                    ? 'bg-[#152B20] border border-emerald-400/60 text-emerald-200 cursor-default'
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

          {/* Sky Event Field Tune-Up Blueprint Cards */}
          {reward.tuneUpChoices.length > 0 && !reward.tuneUpPicked && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h3 className="font-display text-lg font-bold text-[#FCE9BD] inline-flex items-center gap-2 drop-shadow">
                  <Sparkles className="w-4 h-4 text-sky-300" />
                  <span>Sky Event Reward · Pick 1 Field Tune-Up</span>
                </h3>
                {pendingSlotEnchant && (
                  <span className="px-3 py-1 rounded-md bg-[#281A0B] border border-[#F5C563] text-xs font-mono-tabular font-bold text-[#FDE047]">
                    Click a brass chamber below to install {pendingSlotEnchant.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reward.tuneUpChoices.map((tu) => {
                  const isArmed = pendingSlotEnchant?.id === tu.id;
                  return (
                    <button
                      key={tu.id}
                      type="button"
                      onClick={() => handleTuneUpClick(tu)}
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
            </section>
          )}

          {/* 1-of-3 Tactile Brass & Parchment Ordnance Draft Cards */}
          {reward.moduleChoices.length > 0 && !reward.modulePicked && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#FFF6E0] drop-shadow">
                  Draft 1 Ordnance Module
                </h3>
                <button
                  type="button"
                  onClick={onSkipModule}
                  className="wh-btn-brass min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5 text-[#2B1705]" />
                  <span>Skip (+{reward.skipScripBonus} Scrip)</span>
                </button>
              </div>

              {fullNotice && (
                <div className="wh-walnut-panel border-rose-500/80 rounded-lg px-4 py-2.5 text-xs text-rose-200 font-medium">
                  Your barrel and Wing Reserve pouches are full. Jettison a module in the rack below or pull Skip for Brass Scrip.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
                {reward.moduleChoices.map((mod) => {
                  const fusion = findFusionTarget(run.barrel, mod.archetypeId);
                  const bp = MODULE_BLUEPRINTS[mod.archetypeId];
                  return (
                    <button
                      key={mod.uid}
                      type="button"
                      onClick={() => handleModuleClick(mod.uid)}
                      className={`wh-parchment-card wh-parchment-card-interactive relative text-left rounded-2xl p-4 sm:p-5 cursor-pointer flex flex-col justify-between gap-3 sm:gap-4 ${
                        fusion ? 'ring-2 ring-[#FDE047]' : ''
                      }`}
                    >
                      <BrassCornerRivets inset="inset-2" />

                      {/* Gold Fuse Wax Seal */}
                      {fusion && (
                        <div className="absolute -top-3 right-4 z-10">
                          <WaxSealStamp label="FUSE TO +" tone="gold" />
                        </div>
                      )}

                      <div className="space-y-3">
                        {/* Card Title & Kind */}
                        <div className="flex items-start justify-between gap-2 pt-0.5">
                          <span className="font-display text-lg font-bold text-[#221408] leading-tight">
                            {mod.name}
                            {fusion ? ' +' : ''}
                          </span>
                          <span className="text-[10.5px] font-mono-tabular uppercase font-extrabold text-[#6E4514] shrink-0">
                            {mod.kind}
                          </span>
                        </div>

                        {/* Recessed Painted Brass Module Crest */}
                        <div className="wh-chamber-bore rounded-xl py-4 px-3 flex items-center justify-center border-2 border-[#B88735]/80">
                          <ItemTypeIcon
                            kind={mod.kind}
                            className="w-10 h-10 text-[#F7CA68] drop-shadow-[0_2px_6px_rgba(245,197,99,0.45)]"
                          />
                        </div>

                        {/* Crisp Walnut Ink Effect Text */}
                        <p className="text-xs sm:text-[13px] text-[#2B180A] leading-relaxed font-semibold">
                          {fusion ? bp.upgradedSummary : mod.summary}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#8A5E22]/35 text-[11px] font-mono-tabular font-bold text-[#5E3A12]">
                        {fusion
                          ? `Upgrades ${fusion.location === 'slot' ? `Chamber ${fusion.index + 1}` : `Reserve Pouch ${fusion.index + 1}`}`
                          : `+ Upgrade: ${bp.upgradedSummary}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Continue Action */}
          <div className="flex items-center justify-end pt-1 pb-2">
            <button
              type="button"
              onClick={onContinue}
              className={`w-full sm:w-auto justify-center min-h-[48px] px-7 py-2.5 rounded-xl font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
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

      {/* Pinned Brass Ordnance Barrel Rack */}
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
          highlightSlotsForEnchant={Boolean(pendingSlotEnchant)}
          onSelectSlotForEnchant={(slotIdx) => {
            if (pendingSlotEnchant) {
              onPickTuneUp(pendingSlotEnchant, slotIdx);
              setPendingSlotEnchant(null);
            }
          }}
        />
      </div>
    </div>
  );
}
