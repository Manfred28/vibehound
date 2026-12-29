import { useEffect, useRef, useState } from 'react';
import workbenchBg from '../assets/images/ui_bg_workbench_spoils_1798115711013.jpg';
import { useSettings } from '../contexts/SettingsContext';
import { soundEngine } from '../game/audio';
import type { ModuleLocation } from '../game/runMap/hangar';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { findFusionTarget, getMissingElement } from '../game/ordnance/draftPool';
import { getDraftRerollCost } from '../game/runMap/draftReroll';
import { RELIC_LORE } from '../game/story/relicLore';
import type { CastPlan, FieldTuneUp, NodeRewardState, RelicId, RunState } from '../game/types';
import { prefersReducedMotion } from '../ui/motion';
import { BrassScripIcon } from './BrassScripIcon';
import { RelicCharm } from './ModuleIcon';
import { PinnedBarrelDock } from './PinnedBarrelDock';
import { ModuleCard, SceneShell, useRareDealtSound } from './SceneShell';
import { BrassCornerRivets, CrimsonRibbonBanner } from './TactileChrome';
import { RuleText } from './Term';
import { useTuneUpFitting } from './TuneUpOverwriteDialog';
import { TuneUpSheets } from './TuneUpSheets';

interface NodeRewardModalProps {
  run: RunState;
  reward: NodeRewardState;
  castPlan: CastPlan;
  chainReadout: ChainReadoutSummary;
  onDraftModule: (uid: string) => 'fused' | 'slotted' | 'reserved' | 'full';
  onSkipModule: () => void;
  /** Swaps the crate for a new one: free with Second Look, else for scrip. */
  onRerollModules: () => void;
  onClaimRelic: (id: RelicId) => void;
  onPickTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  onContinue: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onSellModule: (location: ModuleLocation, index: number) => void;
  showsLore?: boolean;
}

/** Must match the `card-slam` animation length in index.css. */
const SLAM_MS = 260;

export function NodeRewardModal({
  run,
  reward,
  castPlan,
  chainReadout,
  onDraftModule,
  onSkipModule,
  onRerollModules,
  onClaimRelic,
  onPickTuneUp,
  onContinue,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onSellModule,
  showsLore = false,
}: NodeRewardModalProps) {
  const { saved } = useSettings();
  useRareDealtSound(reward.modulePicked ? [] : reward.moduleChoices);
  const [fullNotice, setFullNotice] = useState(false);
  const [slammingUid, setSlammingUid] = useState<string | null>(null);
  const [pendingSlotEnchant, setPendingSlotEnchant] = useState<FieldTuneUp | null>(null);

  const allResolved = reward.modulePicked && reward.relicClaimed && reward.tuneUpPicked;

  // Marked Card puts a second relic on the table.
  const relics = [reward.relicChoice, reward.otherRelicChoice].filter((r) => r != null);

  const draftRef = useRef(onDraftModule);
  draftRef.current = onDraftModule;
  const slamTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (slamTimer.current !== null) window.clearTimeout(slamTimer.current);
    },
    []
  );

  const settleDraft = (uid: string) => {
    slamTimer.current = null;
    const res = draftRef.current(uid);
    setSlammingUid(null);
    setFullNotice(res === 'full');
    if (res !== 'full') soundEngine.playCraftOrbStrike();
  };

  const draft = (uid: string) => {
    if (slammingUid) return;
    if (prefersReducedMotion()) {
      settleDraft(uid);
      return;
    }
    setSlammingUid(uid);
    slamTimer.current = window.setTimeout(() => settleDraft(uid), SLAM_MS);
  };

  const pickTuneUp = (tu: FieldTuneUp) => {
    if (tu.kind === 'slot_enchant') {
      setPendingSlotEnchant(tu);
    } else {
      // Another sheet may still be armed from an earlier tap.
      setPendingSlotEnchant(null);
      onPickTuneUp(tu);
    }
  };

  const fitting = useTuneUpFitting(
    run.barrel,
    (tuneUp, slotIdx) => {
      onPickTuneUp(tuneUp, slotIdx);
      setPendingSlotEnchant(null);
    },
    () => setPendingSlotEnchant(null)
  );

  const rerollCost = getDraftRerollCost(run.rerollsLeft, reward.paidRerolls);

  const showTuneUps = reward.tuneUpChoices.length > 0 && !reward.tuneUpPicked;

  return (
    <SceneShell
      backdropUrl={workbenchBg}
      shade="radial-gradient(ellipse at 50% 30%, rgba(20,12,6,0.12) 0%, rgba(12,7,3,0.6) 100%)"
      dock={
        <PinnedBarrelDock
          barrel={run.barrel}
          castPlan={castPlan}
          chainReadout={chainReadout}
          onSwapSlots={onSwapSlots}
          onMoveSlotToReserve={onMoveSlotToReserve}
          onSwapSlotWithReserve={onSwapSlotWithReserve}
          onSellModule={onSellModule}
          highlightSlotsForEnchant={Boolean(pendingSlotEnchant)}
          onSelectSlotForEnchant={(slotIdx) => {
            if (!pendingSlotEnchant) return;
            fitting.requestFit(pendingSlotEnchant, slotIdx);
          }}
        />
      }
    >
      {fitting.dialog}
      <div className="max-w-[1040px] min-h-full mx-auto flex flex-col gap-3 sm:gap-5 short:gap-2 pt-1">
        <div
          className={`ribbon-unfurl ${
            // On a short screen the unclaimed relic takes the ribbon's room.
            reward.relicChoice && !reward.relicClaimed ? 'short:hidden' : ''
          }`}
        >
          <CrimsonRibbonBanner
            title="Airspace Cleared"
            rightContent={
              <span className="flex items-center gap-4 font-display text-sm sm:text-base font-bold drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
                <span className="inline-flex items-center gap-1.5 text-[#FFD873]">
                  <BrassScripIcon size={20} />+{reward.scripEarned} Scrip
                </span>
                <span className="text-[#EBDCC0]">{run.brassScrip} in hand</span>
                {reward.hullRecovered > 0 && (
                  <span className="text-emerald-200">+{reward.hullRecovered} Hull</span>
                )}
              </span>
            }
          />
        </div>

        {!reward.relicClaimed && relics.length > 0 && (
          <div className={`grid gap-3 short:gap-2 ${relics.length > 1 ? 'sm:grid-cols-2' : ''}`}>
            {relics.map((relic) => (
              <section
                key={relic.id}
                className="card-deal wh-walnut-panel relative rounded-xl px-4 py-3 short:py-2 flex items-center gap-4"
              >
                <BrassCornerRivets inset="inset-1.5" />
                <RelicCharm id={relic.id} className="w-14 h-14 short:w-11 short:h-11 relic-shine" />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-lg sm:text-xl short:text-base font-bold text-[#FFF7E4] leading-tight">
                    {relic.name}
                  </div>
                  <p className="text-sm sm:text-base short:text-[13px] text-[#FFF7E4] leading-snug">
                    <RuleText text={relic.summary} />
                  </p>
                  {showsLore && (
                    <p className="font-display italic text-xs text-[#D4B886] leading-snug mt-1">
                      {RELIC_LORE[relic.id]}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  data-sfx="none"
                  aria-label={`Take ${relic.name}`}
                  onClick={() => {
                    soundEngine.playEscrowUnlock();
                    onClaimRelic(relic.id);
                  }}
                  className="wh-btn-brass min-h-[44px] px-5 rounded-lg text-sm font-bold shrink-0 cursor-pointer"
                >
                  {relics.length > 1 ? 'Take this' : 'Take relic'}
                </button>
              </section>
            ))}
          </div>
        )}

        {showTuneUps && (
          <TuneUpSheets
            choices={reward.tuneUpChoices}
            armedId={pendingSlotEnchant?.id ?? null}
            onPick={pickTuneUp}
          />
        )}

        {!showTuneUps && reward.moduleChoices.length > 0 && !reward.modulePicked && (
          <section className="space-y-3 short:space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg sm:text-2xl short:text-base font-bold text-[#FFF6E0] drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
                Take one from the crate
              </h3>
              <div className="flex flex-wrap justify-end gap-2">
                {rerollCost !== null && (
                  <button
                    type="button"
                    disabled={slammingUid !== null || run.brassScrip < rerollCost}
                    onClick={() => {
                      setFullNotice(false);
                      onRerollModules();
                    }}
                    className="wh-btn-steel min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {rerollCost === 0 ? (
                      'Second look'
                    ) : (
                      <>
                        New crate
                        <BrassScripIcon size={16} />
                        <span className="text-[#FFD873]">-{rerollCost}</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  data-sfx="none"
                  disabled={slammingUid !== null}
                  onClick={() => {
                    soundEngine.playCoinClink();
                    onSkipModule();
                  }}
                  className="wh-btn-steel min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  Sell the crate
                  <BrassScripIcon size={16} />
                  <span className="text-[#FFD873]">+{reward.skipScripBonus}</span>
                </button>
              </div>
            </div>

            {fullNotice && (
              <p role="alert" className="wh-walnut-panel rounded-lg px-4 py-2.5 text-sm text-rose-200">
                No room in the barrel or reserve. Sell a module below, or sell the crate.
              </p>
            )}

            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 short:gap-3 pt-1"
            >
              {reward.moduleChoices.map((mod, i) => {
                const fusion = findFusionTarget(run.barrel, mod.archetypeId);
                return (
                  <ModuleCard
                    key={mod.uid}
                    module={mod}
                    hotkey={i + 1}
                    dealIndex={i}
                    upgraded={Boolean(fusion) || mod.upgraded}
                    recommended={saved.recommendedCards && Boolean(mod.fitsBuild)}
                    fuseNote={
                      fusion
                        ? `Upgrades ${fusion.location === 'slot' ? 'chamber' : 'pouch'} ${fusion.index + 1}`
                        : undefined
                    }
                    missingElement={getMissingElement(mod.archetypeId, run.barrel, run.relicIds)}
                    slamming={slammingUid === mod.uid}
                    dimmed={slammingUid !== null && slammingUid !== mod.uid}
                    onClick={() => draft(mod.uid)}
                  />
                );
              })}
            </div>
          </section>
        )}

        <div className="mt-auto flex justify-end">
          <button
            type="button"
            onClick={onContinue}
            className={`min-h-[46px] short:min-h-[42px] px-7 rounded-xl font-display font-bold text-base cursor-pointer whitespace-nowrap ${
              allResolved ? 'wh-ignition-btn' : 'wh-btn-steel text-sm'
            }`}
          >
            {!allResolved ? 'Leave the rest' : reward.opensBazaar ? "Visit the Baron's Bazaar" : 'Take off'}
          </button>
        </div>
      </div>
    </SceneShell>
  );
}
