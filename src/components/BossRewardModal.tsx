import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import workbenchBg from '../assets/images/ui_bg_workbench_spoils_1798115711013.jpg';
import { soundEngine } from '../game/audio';
import { getBossPlace } from '../game/biomes';
import { twinBreechSplitAt } from '../game/chainCompiler';
import { previewRetrofitOnBarrel, type ChainReadoutSummary } from '../game/chainReadout';
import { getActMap } from '../game/runMap/mapGenerator';
import { canFitRetrofitAt } from '../game/upgrades/airframeRetrofits';
import { findFusionTarget, getMissingElement } from '../game/ordnance/draftPool';
import type { ModuleLocation } from '../game/runMap/hangar';
import { RELIC_LORE } from '../game/story/relicLore';
import type {
  CastPlan,
  NodeRewardState,
  RetrofitId,
  RunState,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { BossTrophy } from './MapTokens';
import { RelicCharm } from './ModuleIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { ModuleCard, SceneShell, useRareDealtSound } from './SceneShell';
import { LastWireStrip, type LastBossWire } from './RadioChatterOverlay';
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
  onDraftModule: (uid: string) => 'fused' | 'slotted' | 'reserved' | 'full';
  onPickRetrofit: (retrofitId: RetrofitId, slotIdx?: number) => void;
  onAdvanceAct: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onSellModule: (location: ModuleLocation, index: number) => void;
  lastBossWire?: LastBossWire | null;
  showsLore?: boolean;
}

/** Which slots end up in which barrel. */
function TwinBarrelSketch({ slotCount }: { slotCount: number }) {
  const splitAt = twinBreechSplitAt(slotCount);
  const slots = Array.from({ length: slotCount }, (_, i) => i);
  const halves = [
    { label: 'A', slots: slots.slice(0, splitAt), tone: 'border-[#F5AE67] text-[#FFD9AE]' },
    { label: 'B', slots: slots.slice(splitAt), tone: 'border-[#8FD3FA] text-[#D3EEFF]' },
  ];
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-bold">
      {halves.map((half) => (
        <span
          key={half.label}
          aria-label={`Barrel ${half.label}: slots ${half.slots[0] + 1} to ${half.slots[half.slots.length - 1] + 1}`}
          className={`inline-flex items-center gap-1 rounded-md border-2 px-1.5 py-1 ${half.tone}`}
        >
          <span className="font-display text-sm mr-0.5">{half.label}</span>
          {half.slots.map((i) => (
            <span key={i} className="w-5 h-5 rounded bg-black/40 flex items-center justify-center font-mono-tabular">
              {i + 1}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

export function BossRewardModal({
  run,
  reward,
  castPlan,
  chainReadout,
  onDraftModule,
  onPickRetrofit,
  onAdvanceAct,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onSellModule,
  lastBossWire = null,
  showsLore = false,
}: BossRewardModalProps) {
  const nextAct = Math.min(3, run.act + 1) as 1 | 2 | 3;
  const actMap = getActMap(run.map, run.act);
  /** A slot-based retrofit waiting for its chamber. */
  const [pendingRetrofit, setPendingRetrofit] = useState<RetrofitId | null>(null);
  const [fullNotice, setFullNotice] = useState(false);
  const rares = reward.modulePicked ? [] : reward.moduleChoices;
  useRareDealtSound(rares);
  const install = (id: RetrofitId, slotIdx?: number) => {
    soundEngine.playWarrantStamp();
    onPickRetrofit(id, slotIdx);
    setPendingRetrofit(null);
  };
  const nextActMap = getActMap(run.map, nextAct);
  const nextBiome = getBossPlace(nextActMap.bossKind);
  const nextActCta =
    nextActMap.bossKind === 'boss_solarius_light'
      ? `Ascend to ${nextBiome.name}`
      : `Descend to ${nextBiome.name}`;

  // One hammer blow per new chamber, in time with `chamber-rivet-on`.
  const granted = reward.slotsGranted;
  useEffect(() => {
    const timers = Array.from({ length: granted }, (_, i) =>
      window.setTimeout(() => soundEngine.playCraftOrbStrike(), 780 + i * 420)
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [granted]);

  return (
    <SceneShell
      backdropUrl={workbenchBg}
      shade="radial-gradient(ellipse at 50% 30%, rgba(42,24,8,0.15) 0%, rgba(12,7,3,0.62) 100%)"
      dock={
        <PinnedBarrelDock
          barrel={run.barrel}
          castPlan={castPlan}
          chainReadout={chainReadout}
          onSwapSlots={onSwapSlots}
          onMoveSlotToReserve={onMoveSlotToReserve}
          onSwapSlotWithReserve={onSwapSlotWithReserve}
          onSellModule={onSellModule}
          newChamberCount={granted}
          highlightSlotsForEnchant={pendingRetrofit !== null}
          canSelectSlotForEnchant={(slotIdx) =>
            pendingRetrofit !== null && canFitRetrofitAt(pendingRetrofit, run.barrel, slotIdx)
          }
          onSelectSlotForEnchant={(slotIdx) => pendingRetrofit && install(pendingRetrofit, slotIdx)}
          enchantHint={pendingRetrofit === 'double_stamped' ? 'Tap a chamber' : 'Tap a gun'}
        />
      }
    >
      <div className="max-w-[1080px] min-h-full mx-auto flex flex-col gap-3 sm:gap-5 short:gap-2 pt-1">
        <div className="flex items-center justify-center gap-4 sm:gap-8">
          <BossTrophy
            bossKind={actMap.bossKind}
            className="w-20 h-20 sm:w-36 sm:h-36 short:w-16 short:h-16 shrink-0"
          />
          <div className="ribbon-unfurl">
            <CrimsonRibbonBanner
              title={`${actMap.bossName} is down`}
              rightContent={
                <span className="flex flex-wrap items-center justify-center gap-x-4 font-display text-sm sm:text-base font-bold drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
                  {granted > 0 && <span className="text-[#FFF1C4]">+{granted} chambers</span>}
                  {reward.hullRecovered > 0 && (
                    <span className="text-emerald-200">+{reward.hullRecovered} Hull</span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[#FFD873]">
                    <BrassScripIcon size={20} />+{reward.scripEarned} Scrip
                  </span>
                </span>
              }
            />
          </div>
        </div>

        {lastBossWire && <LastWireStrip wire={lastBossWire} tone="dark" />}

        {reward.bossRelic && (
          <section
            aria-label="Boss relic"
            className="card-deal wh-walnut-panel relative w-full max-w-[760px] mx-auto rounded-xl px-4 py-3 short:py-2 flex items-center gap-4"
          >
            <BrassCornerRivets inset="inset-1.5" />
            <RelicCharm id={reward.bossRelic.id} className="w-14 h-14 short:w-11 short:h-11 relic-shine" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg sm:text-xl short:text-base font-bold text-[#FFF7E4] leading-tight">
                {reward.bossRelic.name} is yours
              </div>
              <p className="text-[13px] sm:text-sm short:text-xs text-[#EBDCC0] leading-snug">
                {reward.bossRelic.summary}
              </p>
              {showsLore && (
                <p className="font-display italic text-xs sm:text-[13px] text-[#D4B886] leading-snug mt-1">
                  {RELIC_LORE[reward.bossRelic.id]}
                </p>
              )}
            </div>
          </section>
        )}

        {rares.length > 0 && (
          <section aria-label="Rare find" className="w-full max-w-[760px] mx-auto space-y-3 short:space-y-2">
            <h3 className="font-display text-lg sm:text-2xl short:text-base font-bold text-[#FFF6E0] text-center drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
              A rare find in the wreck
            </h3>
            {fullNotice && (
              <p role="alert" className="wh-walnut-panel rounded-lg px-4 py-2.5 text-sm text-rose-200">
                No room in the barrel or reserve. Sell a module below first.
              </p>
            )}
            {rares.map((mod) => (
              <ModuleCard
                key={mod.uid}
                module={mod}
                compact
                dealIndex={0}
                sfx="none"
                upgraded={Boolean(findFusionTarget(run.barrel, mod.archetypeId)) || mod.upgraded}
                missingElement={getMissingElement(mod.archetypeId, run.barrel, run.relicIds)}
                footer={<span className="text-xs font-bold text-[#3730A3]">Tap to take it, or leave it here</span>}
                onClick={() => {
                  const isFull = onDraftModule(mod.uid) === 'full';
                  setFullNotice(isFull);
                  if (!isFull) soundEngine.playCraftOrbStrike();
                }}
              />
            ))}
          </section>
        )}

        <section className="space-y-3 short:space-y-2">
          <h3 className="font-display text-lg sm:text-2xl short:text-base font-bold text-[#FFF6E0] text-center drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
            {reward.retrofitPicked ? 'Rewire your barrel, then press on' : 'Pick a permanent refit'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 short:gap-3">
            {reward.retrofitChoices.map((ret, i) => {
              const isInstalled = run.barrel.retrofits.includes(ret.id);
              // What a slot-based one does depends on the chamber, which is not picked yet.
              const preview = reward.retrofitPicked || ret.slotBased
                ? null
                : previewRetrofitOnBarrel(run.barrel, ret.id, run.relicIds);
              return (
                <div key={ret.id} className="card-deal" style={{ animationDelay: `${120 + i * 110}ms` }}>
                  <button
                    type="button"
                    disabled={reward.retrofitPicked}
                    data-hotkey={i + 1}
                    data-sfx="none"
                    aria-pressed={ret.slotBased ? pendingRetrofit === ret.id : undefined}
                    onClick={() => {
                      if (!ret.slotBased) {
                        install(ret.id);
                        return;
                      }
                      soundEngine.playUiLatch();
                      setPendingRetrofit(pendingRetrofit === ret.id ? null : ret.id);
                    }}
                    className={`wh-blueprint-sheet relative w-full h-full text-left rounded-xl p-4 sm:p-5 short:p-3 transition-transform flex flex-col gap-2 ${
                      isInstalled || pendingRetrofit === ret.id
                        ? 'outline-3 outline-[#FCE09B]'
                        : reward.retrofitPicked
                          ? 'opacity-40 cursor-default'
                          : 'hover:-translate-y-1 hover:ring-2 hover:ring-[#F5C563] cursor-pointer'
                    }`}
                  >
                    <BrassCornerRivets inset="inset-2" />
                    {isInstalled && (
                      <span className="stamp-hit absolute -top-3 right-4 z-10">
                        <WaxSealStamp label="Fitted" tone="gold" />
                      </span>
                    )}
                    <span className="font-display text-xl short:text-base font-bold text-[#FFF9EC] leading-tight">
                      {!reward.retrofitPicked && (
                        <span className="hidden pointer-fine:inline-block wh-keycap mr-1.5 align-[0.1em]">
                          {i + 1}
                        </span>
                      )}
                      {ret.name}
                    </span>
                    <span className="text-sm short:text-xs text-sky-50 leading-snug">
                      {ret.description}
                    </span>
                    {ret.slotBased && !reward.retrofitPicked && (
                      <span className="text-[13px] short:text-xs font-bold text-[#FCE09B] leading-snug">
                        {pendingRetrofit === ret.id
                          ? ret.id === 'double_stamped'
                            ? 'Now tap a chamber in your barrel'
                            : 'Now tap a gun in your barrel'
                          : 'You choose the chamber'}
                      </span>
                    )}
                    {ret.id === 'twin_breech_split' && <TwinBarrelSketch slotCount={run.barrel.slotCount} />}
                    {preview?.changesChain && (
                      <span className="text-[13px] short:text-xs text-[#FFF9EC] leading-snug">
                        <span className="font-bold text-[#FCE09B]">Your barrel: </span>
                        {preview.headline}
                      </span>
                    )}
                    {preview?.newWarnings.map((warning) => (
                      <span
                        key={warning}
                        className="flex items-start gap-1.5 text-xs font-semibold text-amber-300 leading-snug"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <span>{warning}</span>
                      </span>
                    ))}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-auto flex justify-end">
          <button
            type="button"
            disabled={!reward.retrofitPicked}
            onClick={onAdvanceAct}
            className={`min-h-[48px] short:min-h-[42px] px-7 rounded-xl font-display font-bold text-base whitespace-nowrap ${
              reward.retrofitPicked
                ? 'wh-ignition-btn cursor-pointer'
                : 'wh-btn-steel opacity-50 cursor-not-allowed'
            }`}
          >
            {nextActCta}
          </button>
        </div>
      </div>
    </SceneShell>
  );
}
