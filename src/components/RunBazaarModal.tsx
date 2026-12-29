import { useState, type ReactNode } from 'react';
import bazaarBackdropUrl from '../assets/images/baron_bazaar_backdrop_1796303224782.jpg';
import { soundEngine } from '../game/audio';
import type { ModuleLocation } from '../game/runMap/hangar';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { findFusionTarget, getMissingElement } from '../game/ordnance/draftPool';
import { RELIC_LORE } from '../game/story/relicLore';
import { getBaronGreeting, getBaronRumor } from '../game/story/hubChatter';
import type {
  BazaarStock,
  CastPlan,
  FlatDefenseProfile,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { RelicCharm } from './ModuleIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { ModuleCard, SceneShell } from './SceneShell';
import { BrassCornerRivets } from './TactileChrome';
import { RuleText } from './Term';

interface RunBazaarModalProps {
  run: RunState;
  stock: BazaarStock;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  playedBeats?: readonly string[];
  showsLore?: boolean;
  onBuyModule: (offerId: string) => 'fused' | 'slotted' | 'reserved' | 'full' | 'cant_afford';
  onBuyRelic: () => boolean;
  onBuyRepair: () => boolean;
  onLeave: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onSellModule: (location: ModuleLocation, index: number) => void;
}

const BARON_LINES = {
  greet: [
    'Welcome aboard, pup. Touch nothing you cannot pay for.',
    'A customer! And here I was, about to nap on the profits.',
    'Fresh stock. Only slightly shot at.',
  ],
  buy: [
    'A pleasure robbing you. Serving you, I mean.',
    'Sold! No refunds, no returns, no crying.',
    'Excellent taste. Terrible haggling.',
  ],
  repair: ['My crew will patch the holes. Do try not to add more.'],
  broke: ['Your purse is lighter than my whiskers. Come back richer.'],
  full: ['And where would you put it? Your racks are full. Sell me something.'],
  sell: [
    'Second-hand, singed, and mine for a song. Lovely.',
    'I will take it off your wings. Think of it as charity.',
  ],
} as const;

type BaronMood = keyof typeof BARON_LINES;

function PriceTag({ price, affordable, sold }: { price: number; affordable: boolean; sold?: string }) {
  if (sold) {
    return (
      <span className="stamp-hit inline-block px-2 border-2 border-[#8E1724] rounded-sm font-display text-sm font-bold text-[#8E1724] bg-[#F3E3BC]">
        {sold}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 font-display text-lg font-bold ${
        affordable ? 'text-[#7A4A08]' : 'text-[#A11C2B]'
      }`}
    >
      <BrassScripIcon size={18} />
      {price}
    </span>
  );
}

/** Non-module goods on the counter: the relic and the patch crew. */
function CounterCard({
  hotkey,
  icon,
  name,
  summary,
  lore,
  footer,
  inactive,
  onClick,
}: {
  hotkey: number;
  icon: ReactNode;
  name: string;
  summary: string;
  lore?: string;
  footer: ReactNode;
  inactive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-sfx="none"
      data-hotkey={hotkey}
      disabled={inactive}
      onClick={onClick}
      className={`wh-parchment-card relative w-full h-full text-left rounded-xl p-3 short:p-2.5 flex flex-col gap-1.5 short:gap-1 ${
        inactive ? 'opacity-60 cursor-default' : 'wh-parchment-card-interactive cursor-pointer'
      }`}
    >
      <BrassCornerRivets inset="inset-1.5" />
      <span className="flex items-center gap-2.5">
        {icon}
        <span className="font-display text-[15px] short:text-[13px] font-bold text-[#221408] leading-tight">
          <span className="hidden pointer-fine:inline-block short:hidden wh-keycap mr-1.5 align-[0.1em]">
            {hotkey}
          </span>
          {name}
        </span>
      </span>
      <span className="text-xs text-[#2B180A] leading-snug font-medium">
        <RuleText text={summary} />
      </span>
      {lore && (
        <span className="text-xs italic text-[#5E3A12] leading-snug pt-0.5 border-t border-[#8A5E22]/30">
          {lore}
        </span>
      )}
      <span className="mt-auto pt-1">{footer}</span>
    </button>
  );
}

export function RunBazaarModal({
  run,
  stock,
  castPlan,
  defenseProfile,
  chainReadout,
  playedBeats = [],
  showsLore = false,
  onBuyModule,
  onBuyRelic,
  onBuyRepair,
  onLeave,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onSellModule,
}: RunBazaarModalProps) {
  // `turn` picks the line and restarts the bubble's pop.
  const [speech, setSpeech] = useState<{ mood: BaronMood; turn: number }>({
    mood: 'greet',
    turn: run.nodesCleared,
  });
  const lines = BARON_LINES[speech.mood];
  const line =
    speech.mood === 'greet'
      ? getBaronGreeting(run.planeId, speech.turn)
      : lines[speech.turn % lines.length];
  const rumor = getBaronRumor(playedBeats);
  const say = (mood: BaronMood) => {
    if (mood === 'buy' || mood === 'repair') soundEngine.playCoinClink();
    // The barrel rack plays its own coin sound for a sale.
    else if (mood !== 'sell') soundEngine.playUiLatch();
    setSpeech((prev) => ({ mood, turn: prev.turn + 1 }));
  };

  const buyModule = (offerId: string) => {
    const res = onBuyModule(offerId);
    say(res === 'full' ? 'full' : res === 'cant_afford' ? 'broke' : 'buy');
  };

  const canAfford = (price: number) => run.brassScrip >= price;
  const hullFull = run.hull >= defenseProfile.maxHull;
  const relic = stock.relic;

  return (
    <SceneShell
      backdropUrl={bazaarBackdropUrl}
      backdropClass="object-[50%_30%]"
      shade="linear-gradient(180deg, rgba(20,12,5,0.3) 0%, transparent 25%, transparent 50%, rgba(14,8,4,0.78) 100%)"
      dock={
        <PinnedBarrelDock
          barrel={run.barrel}
          castPlan={castPlan}
          chainReadout={chainReadout}
          onSwapSlots={onSwapSlots}
          onMoveSlotToReserve={onMoveSlotToReserve}
          onSwapSlotWithReserve={onSwapSlotWithReserve}
          onSellModule={(location, index) => {
            onSellModule(location, index);
            say('sell');
          }}
        />
      }
    >
      <div className="max-w-[1240px] min-h-full mx-auto flex flex-col">
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-lg bg-[#1E1208]/85 border-2 border-[#C6923A] px-3.5 py-1.5 font-display text-xl short:text-base font-bold text-[#FFD873]">
            <BrassScripIcon size={24} />
            <span key={run.brassScrip} className="number-pop">
              {run.brassScrip}
            </span>
            {stock.discountPct > 0 && (
              <span className="text-sm text-emerald-300">Signet: {stock.discountPct}% off</span>
            )}
          </div>
          <button
            type="button"
            onClick={onLeave}
            className="wh-ignition-btn min-h-[46px] short:min-h-[42px] px-6 rounded-xl font-display font-bold text-base cursor-pointer whitespace-nowrap"
          >
            Cast off
          </button>
        </div>

        {/* The Baron lounges in the painting behind this gap */}
        <div className="relative flex-1 min-h-[150px] sm:min-h-[220px] short:min-h-[44px] flex justify-end short:justify-center">
          <div className="self-start mt-3 sm:absolute sm:left-[47%] sm:top-[22%] sm:mt-0 short:static short:-mt-9 max-w-[310px] short:max-w-[330px] space-y-1.5">
            <p
              key={speech.turn}
              role="status"
              className="baron-bubble rounded-2xl bg-[#FBF1D6] border-2 border-[#5B3712] px-4 py-2.5 short:py-1.5 font-display text-base sm:text-lg short:text-sm font-semibold leading-snug text-[#2B1606] shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
            >
              {line}
            </p>
            {speech.mood === 'greet' && (
              <p className="hidden sm:block short:hidden rounded-xl bg-[#1A1007]/92 border border-[#9B6E2A]/45 px-3 py-2 text-[13px] leading-snug text-[#FFF1D0]">
                “{rumor}”
              </p>
            )}
          </div>
        </div>

        <section
          aria-label="Goods on the counter"
          className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3 pt-4 short:pt-3"
        >
          {stock.modules.map((offer, i) => {
            const fusion = findFusionTarget(run.barrel, offer.module.archetypeId);
            const affordable = canAfford(offer.price);
            return (
              <ModuleCard
                key={offer.offerId}
                compact
                module={offer.module}
                hotkey={i + 1}
                dealIndex={i}
                sfx="none"
                upgraded={Boolean(fusion) && !offer.purchased}
                fuseNote={
                  fusion && !offer.purchased
                    ? `Upgrades ${fusion.location === 'slot' ? 'chamber' : 'pouch'} ${fusion.index + 1}`
                    : undefined
                }
                missingElement={
                  offer.purchased
                    ? null
                    : getMissingElement(offer.module.archetypeId, run.barrel, run.relicIds)
                }
                disabled={offer.purchased}
                dimmed={offer.purchased}
                onClick={() => buyModule(offer.offerId)}
                footer={
                  <PriceTag
                    price={offer.price}
                    affordable={affordable}
                    sold={offer.purchased ? 'Sold' : undefined}
                  />
                }
              />
            );
          })}
          {relic && (
            <CounterCard
              hotkey={4}
              icon={<RelicCharm id={relic.relic.id} className="w-11 h-11 short:w-9 short:h-9" />}
              name={relic.relic.name}
              summary={relic.relic.summary}
              lore={showsLore ? RELIC_LORE[relic.relic.id] : undefined}
              inactive={relic.purchased}
              onClick={() => say(onBuyRelic() ? 'buy' : 'broke')}
              footer={
                <PriceTag
                  price={relic.price}
                  affordable={canAfford(relic.price)}
                  sold={relic.purchased ? 'Sold' : undefined}
                />
              }
            />
          )}
          <CounterCard
            hotkey={relic ? 5 : 4}
            icon={
              <svg viewBox="0 0 24 24" className="w-11 h-11 short:w-9 short:h-9 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="11" fill="#19543D" stroke="#E5C375" strokeWidth="1.5" />
                <path d="M6 15L15 6L18 9L9 18Z" fill="#F6E3B4" stroke="#1A0F06" strokeWidth="0.8" />
                <path d="M10.5 10.5V13.5M13.5 10.5V13.5M10.5 12H13.5" stroke="#19543D" strokeWidth="1.2" />
              </svg>
            }
            name="Patch crew"
            summary={`Repairs ${stock.repairAmount} Hull. You have ${run.hull} of ${defenseProfile.maxHull}.`}
            inactive={stock.repairPurchased || hullFull}
            onClick={() => say(onBuyRepair() ? 'repair' : 'broke')}
            footer={
              <PriceTag
                price={stock.repairCost}
                affordable={canAfford(stock.repairCost)}
                sold={stock.repairPurchased ? 'Patched' : hullFull ? 'Hull full' : undefined}
              />
            }
          />
        </section>
      </div>
    </SceneShell>
  );
}
