import { ArrowRight, Check, Heart, Sparkles } from 'lucide-react';
import { useState } from 'react';
import bazaarBackdropUrl from '../assets/images/baron_bazaar_backdrop_1796303224782.jpg';
import gildedBaronPortraitUrl from '../assets/images/portrait_gilded_baron_1796305436329.jpg';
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
import {
  BrassCornerRivets,
  CrimsonRibbonBanner,
  WaxSealStamp,
} from './TactileChrome';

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
      setNotice('Barrel and Wing Reserve pouches are full. Jettison a module below to make room.');
    } else if (res === 'cant_afford') {
      setNotice('Not enough Brass Scrip for that module.');
    } else {
      setNotice(null);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#160E07] text-[#FAF2E2] select-none overflow-hidden">
      {/* Painted Gilded Baron Bazaar Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={bazaarBackdropUrl}
          alt="Lantern-lit Sky Bazaar supply barge filled with brass curios"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(20, 12, 5, 0.72) 0%, rgba(20, 12, 5, 0.54) 45%, rgba(14, 8, 4, 0.85) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-3 sm:py-5 wh-safe-top">
        <div className="max-w-[1040px] mx-auto space-y-4 sm:space-y-5">
          {/* Painted Ribbon + Gilded Baron Portrait Medallion */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full p-[3px] shrink-0 bg-gradient-to-b from-[#FCE29A] via-[#C38C30] to-[#5E3A0B] shadow-lg">
                <img
                  src={gildedBaronPortraitUrl}
                  alt="The Gilded Baron"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <CrimsonRibbonBanner
                  kicker={`Act ${run.act} Supply Barge`}
                  title="Gilded Baron's Sky Bazaar"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono-tabular">
              {stock.discountPct > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#132B20]/90 border border-emerald-400/70 text-emerald-200 font-bold">
                  Signet -{stock.discountPct}%
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2A1416]/90 border border-rose-400/60 text-rose-200 font-bold">
                <Heart className="w-3.5 h-3.5" />
                <span>
                  {run.hull}/{defenseProfile.maxHull}
                </span>
              </span>
              <span className="wh-hud-bezel px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#FFF7E2]">
                <BrassScripIcon className="w-4 h-4" />
                <span>{run.brassScrip} Scrip</span>
              </span>
            </div>
          </div>

          {notice && (
            <div className="wh-walnut-panel border-rose-500/80 rounded-lg px-4 py-2.5 text-xs text-rose-200 font-medium">
              {notice}
            </div>
          )}

          {/* Ordnance Crates For Sale */}
          <section className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#FCE9BD] drop-shadow">
              Ordnance Counter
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
                    className={`wh-parchment-card relative text-left rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                      offer.purchased
                        ? 'opacity-50 cursor-default'
                        : canAfford
                          ? 'wh-parchment-card-interactive cursor-pointer'
                          : 'opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <BrassCornerRivets inset="inset-1.5" />
                    {fusion && !offer.purchased && (
                      <div className="absolute -top-3 right-3 z-10">
                        <WaxSealStamp label="FUSE TO +" tone="gold" />
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <ItemTypeIcon kind={offer.module.kind} className="w-4 h-4 text-[#784A0C]" />
                          <span className="font-display text-base font-bold text-[#221408]">
                            {offer.module.name}
                            {fusion ? ' +' : ''}
                          </span>
                        </span>
                        <span className="text-[10.5px] font-mono-tabular uppercase font-extrabold text-[#6E4514]">
                          {offer.module.kind}
                        </span>
                      </div>
                      <p className="text-xs text-[#2E1B0B] leading-relaxed font-medium">
                        {fusion ? bp.upgradedSummary : offer.module.summary}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#8A5E22]/35 flex items-center justify-between text-xs font-mono-tabular">
                      {offer.purchased ? (
                        <span className="text-[#185D43] inline-flex items-center gap-1 font-extrabold">
                          <Check className="w-3.5 h-3.5" />
                          <span>Purchased</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-extrabold ${
                            canAfford
                              ? 'bg-[#2A1A0B] text-[#F7CA68]'
                              : 'bg-[#3D151B] text-rose-200'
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

          {/* Gilded Relic Chest + Dockside Patch Crew */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stock.relic && (
              <button
                type="button"
                disabled={stock.relic.purchased || run.brassScrip < stock.relic.price}
                onClick={onBuyRelic}
                className={`wh-walnut-panel relative text-left rounded-2xl p-4 transition-transform flex flex-col justify-between gap-3 ${
                  stock.relic.purchased
                    ? 'opacity-50 cursor-default'
                    : run.brassScrip >= stock.relic.price
                      ? 'hover:-translate-y-1 hover:ring-2 hover:ring-[#F5C563] cursor-pointer'
                      : 'opacity-70 cursor-not-allowed'
                }`}
              >
                <BrassCornerRivets inset="inset-1.5" />
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center border-2 border-[#FCE19D]"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, ${stock.relic.relic.accentColor}, #2B180A 90%)`,
                    }}
                  >
                    <Sparkles className="w-4 h-4 text-[#FFF8E6]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-mono-tabular uppercase tracking-wider font-bold text-[#F5CB72]">
                      Rare Aviation Relic
                    </div>
                    <div className="font-display text-lg font-bold text-[#FFF6E0]">
                      {stock.relic.relic.name}
                    </div>
                    <p className="text-xs text-[#E5D3B3] leading-relaxed">
                      {stock.relic.relic.summary}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#9B6E2A]/35 text-xs font-mono-tabular">
                  {stock.relic.purchased ? (
                    <span className="text-emerald-300 inline-flex items-center gap-1 font-bold">
                      <Check className="w-3.5 h-3.5" />
                      <span>Purchased</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        run.brassScrip >= stock.relic.price
                          ? 'text-[#F7CA68]'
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
              className={`wh-walnut-panel relative text-left rounded-2xl p-4 transition-transform flex flex-col justify-between gap-3 ${
                stock.repairPurchased || run.hull >= defenseProfile.maxHull
                  ? 'opacity-50 cursor-default'
                  : run.brassScrip >= stock.repairCost
                    ? 'hover:-translate-y-1 hover:ring-2 hover:ring-emerald-400 cursor-pointer'
                    : 'opacity-70 cursor-not-allowed'
              }`}
            >
              <BrassCornerRivets inset="inset-1.5" />
              <div className="space-y-1">
                <div className="text-[10.5px] font-mono-tabular uppercase tracking-wider font-bold text-emerald-300">
                  Dockside Patch Crew
                </div>
                <div className="font-display text-lg font-bold text-[#FFF6E0]">
                  Patch Airframe (+{stock.repairAmount} Hull)
                </div>
                <p className="text-xs text-[#E5D3B3]">
                  Restore up to 35% of your Max Hull before returning to the sky chart.
                </p>
              </div>
              <div className="pt-2 border-t border-[#9B6E2A]/35 text-xs font-mono-tabular">
                {stock.repairPurchased ? (
                  <span className="text-emerald-300 inline-flex items-center gap-1 font-bold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Repaired</span>
                  </span>
                ) : run.hull >= defenseProfile.maxHull ? (
                  <span className="text-[#BCA782]">Hull Already Full</span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      run.brassScrip >= stock.repairCost
                        ? 'text-[#F7CA68]'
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

          <div className="flex items-center justify-end pt-1 pb-2">
            <button
              type="button"
              onClick={onLeave}
              className="wh-btn-brass w-full sm:w-auto justify-center min-h-[48px] px-7 py-2.5 rounded-xl font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Return to Sky Chart</span>
              <ArrowRight className="w-4 h-4 text-[#231405]" />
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
        />
      </div>
    </div>
  );
}
