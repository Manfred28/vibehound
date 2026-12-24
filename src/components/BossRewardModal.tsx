import { AlertTriangle, ArrowRight, Check, Heart, PlusCircle } from 'lucide-react';
import workbenchBg from '../assets/images/ui_bg_workbench_spoils_1798115711013.jpg';
import { previewRetrofitOnBarrel, type ChainReadoutSummary } from '../game/chainReadout';
import type {
  CastPlan,
  NodeRewardState,
  RetrofitId,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import {
  BrassCornerRivets,
  CrimsonRibbonBanner,
  WaxSealStamp,
} from './TactileChrome';

interface BossRewardModalProps {
  run: RunState;
  reward: NodeRewardState;
  castPlan: CastPlan;
  chainReadout: ChainReadoutSummary;
  onPickRetrofit: (retrofitId: RetrofitId) => void;
  onAdvanceAct: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
}

export function BossRewardModal({
  run,
  reward,
  castPlan,
  chainReadout,
  onPickRetrofit,
  onAdvanceAct,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
}: BossRewardModalProps) {
  const nextAct = Math.min(3, run.act + 1);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#160E08] text-[#FAF2E2] select-none overflow-hidden">
      {/* Painted Hangar Workbench Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={workbenchBg}
          alt="Hangar workbench illuminated for Act Boss airframe retrofit"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 35%, rgba(42, 24, 8, 0.42) 0%, rgba(12, 7, 3, 0.84) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-3 sm:py-5 wh-safe-top">
        <div className="max-w-[1040px] mx-auto space-y-4 sm:space-y-6">
          {/* Boss Victory Painted Ribbon Header */}
          <CrimsonRibbonBanner
            kicker={`Act ${run.act} Boss Defeated`}
            title="Airframe Retrofit & Barrel Expansion"
            rightContent={
              <>
                {reward.slotsGranted > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132B20]/90 border border-emerald-400/70 text-emerald-200 font-bold">
                    <PlusCircle className="w-4 h-4" />
                    <span>
                      +{reward.slotsGranted} Barrel Chambers ({run.barrel.slotCount} Total)
                    </span>
                  </span>
                )}
                {reward.hullRecovered > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#2E1318]/90 border border-rose-400/70 text-rose-200 font-bold">
                    <Heart className="w-3.5 h-3.5" />
                    <span>+{reward.hullRecovered} Hull Repaired</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#24160B]/90 border border-[#D4A048]/70 text-[#F7CE70] font-bold">
                  <BrassScripIcon className="w-4 h-4" />
                  <span>+{reward.scripEarned} Scrip</span>
                </span>
              </>
            }
          />

          {/* 1-of-3 Structural Airframe Retrofit Blueprints */}
          <section className="space-y-4">
            <div className="text-center text-sm text-[#F4E4C6] font-medium drop-shadow">
              {reward.retrofitPicked
                ? 'Structural Airframe Retrofit riveted into your chassis. Rewire your expanded barrel below before ascending.'
                : 'Choose 1 permanent Structural Airframe Retrofit to transform how your ordnance barrel fires:'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {reward.retrofitChoices.map((ret) => {
                const isInstalled = run.barrel.retrofits.includes(ret.id);
                const preview = reward.retrofitPicked
                  ? null
                  : previewRetrofitOnBarrel(run.barrel, ret.id, run.relicIds);
                return (
                  <button
                    key={ret.id}
                    type="button"
                    disabled={reward.retrofitPicked}
                    onClick={() => onPickRetrofit(ret.id)}
                    className={`wh-blueprint-sheet relative text-left rounded-2xl p-5 transition-all flex flex-col justify-between gap-4 ${
                      isInstalled
                        ? 'ring-2 ring-[#FCE09B] brightness-115 shadow-[0_0_28px_rgba(245,197,99,0.4)]'
                        : reward.retrofitPicked
                          ? 'opacity-45 cursor-default'
                          : 'hover:-translate-y-1 hover:ring-2 hover:ring-[#F5C563] cursor-pointer shadow-[0_12px_24px_rgba(0,0,0,0.65)]'
                    }`}
                  >
                    <BrassCornerRivets inset="inset-2" />

                    {isInstalled && (
                      <div className="absolute -top-3 right-4 z-10">
                        <WaxSealStamp label="INSTALLED" tone="gold" />
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-lg font-bold text-[#FFF9EC]">
                          {ret.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular font-bold text-[#FCE09B] shrink-0">
                          {isInstalled ? (
                            <span className="inline-flex items-center gap-1 text-emerald-300">
                              <Check className="w-3.5 h-3.5" />
                              <span>Bolted</span>
                            </span>
                          ) : (
                            ret.shortTag
                          )}
                        </span>
                      </div>

                      <p className="text-xs sm:text-[13px] text-sky-100/95 leading-relaxed">
                        {ret.description}
                      </p>

                      {preview?.changesChain && (
                        <p className="text-xs text-[#FFF9EC] leading-relaxed">
                          <span className="font-bold text-[#FCE09B]">Your barrel: </span>
                          {preview.headline}
                        </p>
                      )}
                      {preview?.newWarnings.map((warning) => (
                        <p
                          key={warning}
                          className="flex items-start gap-1.5 text-xs font-semibold text-amber-300 leading-relaxed"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{warning}</span>
                        </p>
                      ))}
                    </div>

                    <div className="pt-2.5 border-t border-sky-200/25 text-[11px] font-mono-tabular font-semibold text-sky-200">
                      Permanent Airframe Retrofit
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ascend to Next Act */}
          <div className="flex items-center justify-end pt-1 pb-2">
            <button
              type="button"
              disabled={!reward.retrofitPicked}
              onClick={onAdvanceAct}
              className={`w-full sm:w-auto justify-center min-h-[50px] px-7 py-2.5 rounded-xl font-display font-bold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap ${
                reward.retrofitPicked
                  ? 'wh-ignition-btn cursor-pointer'
                  : 'wh-btn-steel opacity-50 cursor-not-allowed'
              }`}
            >
              <span>Ascend to Act {nextAct} Sky Chart</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Pinned Brass Barrel Dock showing newly unlocked +2 chambers */}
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
        />
      </div>
    </div>
  );
}
