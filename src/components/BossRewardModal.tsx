import { ArrowRight, Check, Crown, Heart, PlusCircle } from 'lucide-react';
import type { ChainReadoutSummary } from '../game/chainReadout';
import type {
  CastPlan,
  NodeRewardState,
  RetrofitId,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';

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
    <div className="fixed inset-0 z-30 flex flex-col bg-[#080C17]/97 text-[#FAF2E2] select-none">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-[960px] mx-auto space-y-6">
          {/* Boss Victory Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#D4A048]/45">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                <Crown className="w-4 h-4" />
                <span>Act {run.act} Boss Defeated</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2]">
                Airframe Retrofit &amp; Barrel Expansion
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
              {reward.slotsGranted > 0 && (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-bold">
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    +{reward.slotsGranted} Barrel Slots ({run.barrel.slotCount} Total)
                  </span>
                </span>
              )}
              {reward.hullRecovered > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                  <Heart className="w-3.5 h-3.5" />
                  <span>+{reward.hullRecovered} Hull Repaired</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-[#F5C563] font-semibold">
                <BrassScripIcon className="w-4 h-4" />
                <span>+{reward.scripEarned} Scrip</span>
              </span>
            </div>
          </div>

          {/* 1-of-3 Structural Airframe Retrofits */}
          <section className="space-y-3">
            <div className="text-sm text-[#CBD5E1]">
              {reward.retrofitPicked
                ? 'Structural Airframe Retrofit installed. Rewire your expanded barrel below before ascending.'
                : 'Choose 1 permanent Structural Airframe Retrofit to reshape how your barrel fires:'}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {reward.retrofitChoices.map((ret) => {
                const isInstalled = run.barrel.retrofits.includes(ret.id);
                return (
                  <button
                    key={ret.id}
                    type="button"
                    disabled={reward.retrofitPicked}
                    onClick={() => onPickRetrofit(ret.id)}
                    className={`text-left rounded-xl border p-4 transition-colors space-y-2.5 ${
                      isInstalled
                        ? 'bg-[#1D1729] border-violet-400 ring-1 ring-violet-400/80'
                        : reward.retrofitPicked
                          ? 'bg-[#101624] border-[#222C3F] opacity-50 cursor-default'
                          : 'bg-[#131A2B] hover:bg-[#1B243A] border-[#334155] hover:border-[#F5C563] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-display text-lg font-bold"
                        style={{ color: ret.accentColor }}
                      >
                        {ret.name}
                      </span>
                      <span className="text-[11px] font-mono-tabular font-semibold text-[#E2E8F0]">
                        {isInstalled ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Check className="w-3.5 h-3.5" />
                            <span>Installed</span>
                          </span>
                        ) : (
                          ret.shortTag
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[#DCE3EE] leading-relaxed">
                      {ret.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ascend CTA */}
          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              disabled={!reward.retrofitPicked}
              onClick={onAdvanceAct}
              className="wh-btn-brass min-h-[48px] px-7 py-3 rounded-lg font-display font-bold text-sm inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <span>Chart Act {nextAct}</span>
              <ArrowRight className="w-4 h-4 text-[#231405]" />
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
      />
    </div>
  );
}
