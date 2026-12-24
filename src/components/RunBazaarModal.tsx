import { ArrowRight, Check, Heart, Store } from 'lucide-react';
import { useState } from 'react';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { findFusionTarget } from '../game/ordnance/draftPool';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type {
  BazaarStock,
  CastPlan,
  FlatDefenseProfile,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { ItemTypeIcon } from './ItemTypeIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';

interface RunBazaarModalProps {
  run: RunState;
  stock: BazaarStock;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  onBuyModule: (offerId: string) => 'fused' | 'slotted' | 'reserved' | 'full' | 'cant_afford';
  onBuyRelic: () => boolean;
  onBuyRepair: () => boolean;
  onLeave: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onDiscardReserve: (reserveIdx: number) => void;
  onDiscardSlot: (slotIdx: number) => void;
}

export function RunBazaarModal({
  run,
  stock,
  castPlan,
  defenseProfile,
  chainReadout,
  onBuyModule,
  onBuyRelic,
  onBuyRepair,
  onLeave,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onDiscardReserve,
  onDiscardSlot,
}: RunBazaarModalProps) {
  const [notice, setNotice] = useState<string | null>(null);

  const handleBuyModule = (offerId: string) => {
    const res = onBuyModule(offerId);
    if (res === 'full') {
      setNotice('Barrel and Wing Reserve are full. Jettison a module below to make room.');
    } else if (res === 'cant_afford') {
      setNotice('Not enough Brass Scrip for that module.');
    } else {
      setNotice(null);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0A0E17]/97 text-[#FAF2E2] select-none">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-[960px] mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#D4A048]/40">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                <Store className="w-4 h-4" />
                <span>Sky Bazaar · Act {run.act}</span>
                {stock.discountPct > 0 && (
                  <span className="text-emerald-300">
                    · Baron&apos;s Signet -{stock.discountPct}%
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF2E2]">
                Gilded Baron&apos;s Supply Barge
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono-tabular">
              <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold">
                <Heart className="w-3.5 h-3.5" />
                <span>
                  {run.hull}/{defenseProfile.maxHull} Hull
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F5C563] text-sm font-bold">
                <BrassScripIcon className="w-4 h-4" />
                <span>{run.brassScrip} Brass Scrip</span>
              </span>
            </div>
          </div>

          {notice && (
            <div className="rounded-lg bg-[#27151B] border border-rose-500/60 px-3.5 py-2 text-xs text-rose-200">
              {notice}
            </div>
          )}

          {/* Modules For Sale */}
          <section className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#FAF2E2]">
              Ordnance Modules
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {stock.modules.map((offer) => {
                const canAfford = run.brassScrip >= offer.price;
                const fusion = findFusionTarget(run.barrel, offer.module.archetypeId);
                const bp = MODULE_BLUEPRINTS[offer.module.archetypeId];
                return (
                  <button
                    key={offer.offerId}
                    type="button"
                    disabled={offer.purchased || !canAfford}
                    onClick={() => handleBuyModule(offer.offerId)}
                    className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                      offer.purchased
                        ? 'bg-[#0F1521] border-[#222B3E] opacity-55 cursor-default'
                        : canAfford
                          ? 'bg-[#131A29] hover:bg-[#1B2438] border-[#334155] hover:border-[#F5C563] cursor-pointer'
                          : 'bg-[#111622] border-[#252E40] opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <ItemTypeIcon type={offer.module.kind} className="w-4 h-4" />
                          <span className="font-display text-base font-bold text-[#FAF2E2]">
                            {offer.module.name}
                            {fusion ? '+' : ''}
                          </span>
                        </span>
                        <span className="text-[11px] font-mono-tabular uppercase text-[#9AA5B8]">
                          {offer.module.kind}
                        </span>
                      </div>
                      {fusion && !offer.purchased && (
                        <div className="text-xs font-semibold text-[#FDE047]">
                          Duplicate Fusion → +
                        </div>
                      )}
                      <p className="text-xs text-[#DCE3EE] leading-relaxed">
                        {fusion ? bp.upgradedSummary : offer.module.summary}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[#222D40] flex items-center justify-between text-xs font-mono-tabular">
                      {offer.purchased ? (
                        <span className="text-emerald-300 inline-flex items-center gap-1 font-semibold">
                          <Check className="w-3.5 h-3.5" />
                          <span>Purchased</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            canAfford ? 'text-[#F5C563]' : 'text-rose-300'
                          }`}
                        >
                          <BrassScripIcon className="w-3.5 h-3.5" />
                          <span>{offer.price} Scrip</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Relic + Field Hull Repair */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stock.relic && (
              <button
                type="button"
                disabled={stock.relic.purchased || run.brassScrip < stock.relic.price}
                onClick={onBuyRelic}
                className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  stock.relic.purchased
                    ? 'bg-[#0F1521] border-[#222B3E] opacity-55 cursor-default'
                    : run.brassScrip >= stock.relic.price
                      ? 'bg-[#151A2A] hover:bg-[#1E253B] border-[#D4A048]/50 hover:border-[#F5C563] cursor-pointer'
                      : 'bg-[#111622] border-[#252E40] opacity-65 cursor-not-allowed'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                    Rare Aviation Relic
                  </div>
                  <div
                    className="font-display text-lg font-bold"
                    style={{ color: stock.relic.relic.accentColor }}
                  >
                    {stock.relic.relic.name}
                  </div>
                  <p className="text-xs text-[#DCE3EE] leading-relaxed">
                    {stock.relic.relic.summary}
                  </p>
                </div>
                <div className="pt-2.5 border-t border-[#222D40] text-xs font-mono-tabular">
                  {stock.relic.purchased ? (
                    <span className="text-emerald-300 inline-flex items-center gap-1 font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      <span>Purchased</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        run.brassScrip >= stock.relic.price
                          ? 'text-[#F5C563]'
                          : 'text-rose-300'
                      }`}
                    >
                      <BrassScripIcon className="w-3.5 h-3.5" />
                      <span>{stock.relic.price} Scrip</span>
                    </span>
                  )}
                </div>
              </button>
            )}

            <button
              type="button"
              disabled={
                stock.repairPurchased ||
                run.brassScrip < stock.repairCost ||
                run.hull >= defenseProfile.maxHull
              }
              onClick={onBuyRepair}
              className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                stock.repairPurchased || run.hull >= defenseProfile.maxHull
                  ? 'bg-[#0F1521] border-[#222B3E] opacity-55 cursor-default'
                  : run.brassScrip >= stock.repairCost
                    ? 'bg-[#101F1C] hover:bg-[#152B26] border-emerald-500/45 hover:border-emerald-300 cursor-pointer'
                    : 'bg-[#111622] border-[#252E40] opacity-65 cursor-not-allowed'
              }`}
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-emerald-300">
                  Dockside Patch Crew
                </div>
                <div className="font-display text-lg font-bold text-[#FAF2E2]">
                  Patch Airframe (+{stock.repairAmount} Hull)
                </div>
                <p className="text-xs text-[#CBD5E1]">
                  Restore up to 35% of your Max Hull before returning to the sky chart.
                </p>
              </div>
              <div className="pt-2.5 border-t border-[#1D312C] text-xs font-mono-tabular">
                {stock.repairPurchased ? (
                  <span className="text-emerald-300 inline-flex items-center gap-1 font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Repaired</span>
                  </span>
                ) : run.hull >= defenseProfile.maxHull ? (
                  <span className="text-[#9AA5B8]">Hull Already Full</span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      run.brassScrip >= stock.repairCost
                        ? 'text-[#F5C563]'
                        : 'text-rose-300'
                    }`}
                  >
                    <BrassScripIcon className="w-3.5 h-3.5" />
                    <span>{stock.repairCost} Scrip</span>
                  </span>
                )}
              </div>
            </button>
          </section>

          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              onClick={onLeave}
              className="wh-btn-brass min-h-[46px] px-7 py-2.5 rounded-lg font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Return to Sky Chart</span>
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
