import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import hangarWorkshopBg from '../assets/images/hangar_workshop_backdrop_1796735331921.jpg';
import { soundEngine } from '../game/audio';
import type { ChainReadoutSummary } from '../game/chainReadout';
import { getHangarSupply } from '../game/ascension';
import { createModuleItem } from '../game/ordnance/moduleCatalog';
import { getRelicHangarRepairFraction } from '../game/relics/relicHooks';
import {
  canMoveTuneUpTo,
  getModuleAt,
  getTradeInOffers,
  tradeInModule,
  type ModuleLocation,
} from '../game/runMap/hangar';
import type {
  CastPlan,
  FieldTuneUp,
  FlatDefenseProfile,
  HangarStationId,
  ModuleArchetypeId,
  RunState,
} from '../game/types';
import { type ModulePick, PinnedBarrelDock } from './PinnedBarrelDock';
import { ModuleCard, SceneShell } from './SceneShell';
import { getMissingElement } from '../game/ordnance/draftPool';
import { getHangarBenchNote } from '../game/story/hubChatter';
import { PlaneFigure } from './PlaneFigure';
import { useTuneUpFitting } from './TuneUpOverwriteDialog';
import { TuneUpSheets } from './TuneUpSheets';

interface FieldHangarModalProps {
  run: RunState;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  chainReadout: ChainReadoutSummary;
  onRepairHull: () => void;
  onUpgradeModule: (location: ModuleLocation, index: number) => void;
  onApplyTuneUp: (tuneUp: FieldTuneUp, targetSlotIndex?: number) => void;
  onTradeIn: (location: ModuleLocation, index: number, archetypeId: ModuleArchetypeId) => void;
  onMoveTuneUp: (from: number, to: number) => void;
  onLeave: () => void;
  onSwapSlots: (idxA: number, idxB: number) => void;
  onMoveSlotToReserve: (slotIdx: number) => void;
  onSwapSlotWithReserve: (slotIdx: number, reserveIdx: number) => void;
  onSellModule: (location: ModuleLocation, index: number) => void;
}

const SPARKS = [
  [-38, -34],
  [-16, -50],
  [14, -48],
  [36, -30],
] as const;

function AnvilProp() {
  return (
    <div className="relative w-full h-full">
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M34 92H86L80 72H40Z" fill="#5B3A1C" stroke="#1A0F06" strokeWidth="3" />
        <path d="M48 72C50 62 48 58 40 54H18C10 52 6 46 4 40H104V50C92 50 80 56 76 72Z" fill="#59616B" stroke="#1A0F06" strokeWidth="3" strokeLinejoin="round" />
        <path d="M8 42H102" stroke="#C9D3DD" strokeWidth="3" />
        <rect x="48" y="30" width="26" height="10" rx="3" fill="#FF9A3D" stroke="#1A0F06" strokeWidth="2.5" />
        <g className="hangar-hammer">
          <path d="M66 24L112 6" stroke="#8A5A2B" strokeWidth="7" strokeLinecap="round" />
          <path d="M52 16L74 10L80 30L58 36Z" fill="#A8B2BC" stroke="#1A0F06" strokeWidth="3" strokeLinejoin="round" />
        </g>
      </svg>
      {SPARKS.map(([dx, dy]) => (
        <span
          key={dx}
          className="hangar-spark absolute left-1/2 top-[34%] w-1.5 h-1.5 rounded-full bg-[#FFD35C]"
          style={{ '--spark-dx': `${dx}px`, '--spark-dy': `${dy}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

function BlueprintProp() {
  return (
    <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
      <path d="M12 30L92 14L108 78L28 94Z" fill="#1F5B8F" stroke="#0B1E31" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 38L88 25M28 54L62 47M32 70L58 65" stroke="#BFE0FF" strokeWidth="2" opacity="0.6" />
      <path d="M62 60L98 52M80 44L84 74M70 74L96 68" stroke="#EAF6FF" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="12" cy="30" rx="6" ry="9" fill="#2F76B4" stroke="#0B1E31" strokeWidth="2.5" />
      <path d="M16 90L58 34L66 40L24 96Z" fill="#C9A24A" stroke="#1A0F06" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M52 24C62 18 74 26 72 38L64 34L60 40L66 46C56 50 46 42 48 32Z" fill="#E0BE6A" stroke="#1A0F06" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Two module crates trading places. */
function TradeBenchProp() {
  return (
    <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
      <path d="M6 72H114V82H6Z" fill="#8A5A2B" stroke="#1A0F06" strokeWidth="3" strokeLinejoin="round" />
      <path d="M16 82H26V98H16ZM94 82H104V98H94Z" fill="#5B3A1C" stroke="#1A0F06" strokeWidth="3" />
      <rect x="12" y="38" width="36" height="34" rx="4" fill="#C66B2B" stroke="#1A0F06" strokeWidth="3" />
      <circle cx="30" cy="55" r="9" fill="#2B180A" stroke="#F5AE67" strokeWidth="3" />
      <rect x="72" y="38" width="36" height="34" rx="4" fill="#2F86B8" stroke="#1A0F06" strokeWidth="3" />
      <path d="M90 45L99 55L90 65L81 55Z" fill="#0F3B57" stroke="#8FD3FA" strokeWidth="3" strokeLinejoin="round" />
      <path d="M34 26C44 10 70 8 82 20" fill="none" stroke="#FFD35C" strokeWidth="5" strokeLinecap="round" />
      <path d="M88 10L87 28L71 22Z" fill="#FFD35C" stroke="#1A0F06" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** A tune-up collar being carried from one chamber to the next. */
function MoveTuneUpProp() {
  return (
    <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
      <rect x="6" y="56" width="108" height="26" rx="8" fill="#B88735" stroke="#1A0F06" strokeWidth="3" />
      <path d="M10 63H110" stroke="#F5DC9A" strokeWidth="3" strokeLinecap="round" />
      <path d="M42 56V82M78 56V82" stroke="#1A0F06" strokeWidth="3" />
      <rect x="14" y="50" width="20" height="38" rx="4" fill="none" stroke="#6EE7B7" strokeWidth="3" strokeDasharray="5 5" />
      <rect x="86" y="50" width="20" height="38" rx="4" fill="#34D399" stroke="#1A0F06" strokeWidth="3" />
      <path d="M24 40C34 14 74 10 92 28" fill="none" stroke="#FFD35C" strokeWidth="5" strokeLinecap="round" />
      <path d="M99 18L97 40L80 31Z" fill="#FFD35C" stroke="#1A0F06" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Something standing in the hangar that you can walk up to and use. */
function HangarProp({
  hotkey,
  title,
  detail,
  sfx,
  onClick,
  children,
}: {
  hotkey: number;
  title: string;
  detail: string;
  sfx?: 'none';
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-hotkey={hotkey}
      data-sfx={sfx}
      onClick={onClick}
      className="hangar-prop group flex sm:flex-col items-center sm:justify-end gap-3 sm:gap-2 min-w-0 cursor-pointer"
    >
      <span className="hangar-prop-art relative shrink-0 w-28 h-24 sm:w-full sm:h-[min(34vh,260px)] short:h-[118px]">
        <span className="hangar-lamp-pool absolute inset-x-[4%] bottom-[-4%] h-[46%] rounded-[50%]" />
        <span className="absolute inset-0 flex items-center justify-center">{children}</span>
      </span>
      <span className="map-tag relative block w-full sm:w-auto sm:max-w-[270px] text-left sm:text-center px-4 py-2 short:py-1">
        <span className="block font-display text-lg sm:text-xl short:text-base font-bold leading-tight">
          <span className="hidden pointer-fine:inline-block wh-keycap mr-1.5 align-[0.1em]">{hotkey}</span>
          {title}
        </span>
        <span className="block text-[13px] short:text-xs font-medium leading-snug text-[#4F2E10]">{detail}</span>
      </span>
    </button>
  );
}

export function FieldHangarModal({
  run,
  castPlan,
  defenseProfile,
  chainReadout,
  onRepairHull,
  onUpgradeModule,
  onApplyTuneUp,
  onTradeIn,
  onMoveTuneUp,
  onLeave,
  onSwapSlots,
  onMoveSlotToReserve,
  onSwapSlotWithReserve,
  onSellModule,
}: FieldHangarModalProps) {
  const [mode, setMode] = useState<'menu' | HangarStationId>('menu');
  const [tradeFrom, setTradeFrom] = useState<{ location: ModuleLocation; index: number } | null>(
    null
  );
  const [moveFrom, setMoveFrom] = useState<number | null>(null);
  const [pendingEnchant, setPendingEnchant] = useState<FieldTuneUp | null>(null);

  const repairFraction = getRelicHangarRepairFraction(run.relicIds) * getHangarSupply(run.ascension);
  const repairPct = Math.round(repairFraction * 100);
  const repairAmount = Math.round(defenseProfile.maxHull * repairFraction);
  const hasAceMechanic = run.relicIds.includes('ace_mechanic');

  const hullFull = run.hull >= defenseProfile.maxHull;

  const applyTuneUp = (tuneUp: FieldTuneUp, slotIdx?: number) => {
    soundEngine.playCraftOrbStrike();
    onApplyTuneUp(tuneUp, slotIdx);
  };

  const fitting = useTuneUpFitting(
    run.barrel,
    (tuneUp, slotIdx) => {
      applyTuneUp(tuneUp, slotIdx);
      setPendingEnchant(null);
    },
    () => setPendingEnchant(null)
  );

  const tradeItem = tradeFrom ? getModuleAt(run.barrel, tradeFrom.location, tradeFrom.index) : null;
  const tradeOffers = useMemo(
    () =>
      tradeFrom
        ? getTradeInOffers(run, run.hangarTradeOrder, tradeFrom.location, tradeFrom.index).map((id) =>
            createModuleItem(id, tradeItem?.upgraded)
          )
        : [],
    [run, tradeFrom, tradeItem]
  );
  const moving = moveFrom === null ? undefined : run.barrel.enchantments[moveFrom];

  const backToMenu = () => {
    setPendingEnchant(null);
    setTradeFrom(null);
    setMoveFrom(null);
    setMode('menu');
  };

  const modulePicks: Partial<Record<typeof mode, ModulePick>> = {
    forge: {
      hint: 'Tap Base module to +',
      canPick: (item) => !item.upgraded,
      onPick: (location, index) => {
        soundEngine.playCraftOrbStrike();
        onUpgradeModule(location, index);
      },
    },
    trade_in: {
      hint: 'Tap module to swap out',
      canPick: (_item, location, index) =>
        getTradeInOffers(run, run.hangarTradeOrder, location, index).length > 0,
      onPick: (location, index) => setTradeFrom({ location, index }),
    },
  };

  const stations: Record<
    HangarStationId,
    { title: string; detail: string; art: ReactNode }
  > = {
    forge: {
      title: 'Forge a module',
      detail: `Upgrade one to +${hasAceMechanic ? ', and repair 15 Hull' : ''}`,
      art: <AnvilProp />,
    },
    trade_in: {
      title: 'Trade in a module',
      detail: 'Swap one for another of its kind',
      art: <TradeBenchProp />,
    },
    tune_up: {
      title: 'Fit a tune-up',
      detail: 'Pick 1 of 3 blueprints',
      art: <BlueprintProp />,
    },
    move_tune_up: {
      title: 'Move a tune-up',
      detail: 'Refit one to another chamber',
      art: <MoveTuneUpProp />,
    },
  };

  const heading: Record<typeof mode, string> = {
    menu: 'One job before dawn',
    forge: 'Which module goes on the anvil?',
    trade_in: tradeItem ? `Swap ${tradeItem.name} for` : 'Which module are you trading in?',
    tune_up: 'One job before dawn',
    move_tune_up: moving
      ? `Which chamber gets ${moving.name}?`
      : 'Which tune-up are you moving?',
  };

  const repairProp = (hotkey: number) => (
    <HangarProp
      hotkey={hotkey}
      title={`Patch the plane, +${repairAmount}`}
      detail={
        hullFull
          ? 'Hull is already full'
          : `Hull ${run.hull} of ${defenseProfile.maxHull}, repairs ${repairPct}%`
      }
      sfx="none"
      onClick={() => {
        soundEngine.playCraftOrbStrike();
        onRepairHull();
      }}
    >
      <PlaneFigure
        planeId={run.planeId}
        fit="height"
        className="h-full drop-shadow-[0_16px_12px_rgba(0,0,0,0.65)]"
      />
    </HangarProp>
  );
  // The plane is the biggest thing in the room, so it stands in the middle.
  const menuOrder: (HangarStationId | 'repair')[] = [
    ...run.hangarStations.slice(0, 1),
    'repair',
    ...run.hangarStations.slice(1),
  ];

  return (
    <SceneShell
      backdropUrl={hangarWorkshopBg}
      backdropClass="object-[50%_60%] scale-[1.05]"
      shade="linear-gradient(180deg, rgba(18,11,5,0.35) 0%, transparent 30%, transparent 55%, rgba(12,7,3,0.55) 100%)"
      dock={
        <PinnedBarrelDock
          barrel={run.barrel}
          castPlan={castPlan}
          chainReadout={chainReadout}
          onSwapSlots={onSwapSlots}
          onMoveSlotToReserve={onMoveSlotToReserve}
          onSwapSlotWithReserve={onSwapSlotWithReserve}
          onSellModule={onSellModule}
          modulePick={modulePicks[mode]}
          highlightSlotsForEnchant={Boolean(pendingEnchant) || mode === 'move_tune_up'}
          enchantHint={
            mode !== 'move_tune_up'
              ? undefined
              : moving
                ? 'Tap its new chamber'
                : 'Tap tune-up to move'
          }
          canSelectSlotForEnchant={(slotIdx) => {
            if (mode !== 'move_tune_up') return true;
            return moveFrom === null
              ? Boolean(run.barrel.enchantments[slotIdx])
              : canMoveTuneUpTo(run.barrel, moveFrom, slotIdx);
          }}
          onSelectSlotForEnchant={(slotIdx) => {
            if (pendingEnchant) {
              fitting.requestFit(pendingEnchant, slotIdx);
            } else if (moveFrom === null) {
              setMoveFrom(slotIdx);
            } else {
              soundEngine.playCraftOrbStrike();
              onMoveTuneUp(moveFrom, slotIdx);
            }
          }}
        />
      }
    >
      {fitting.dialog}
      <div className="max-w-[1100px] min-h-full mx-auto flex flex-col gap-3 short:gap-1">
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-3xl short:text-lg font-bold text-[#FFF1CE] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
              {heading[mode]}
            </h2>
            {mode === 'menu' && (
              <p className="mt-0.5 text-xs sm:text-sm italic text-[#F4DFB4]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {getHangarBenchNote(run.planeId, run.act)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={mode === 'menu' ? onLeave : backToMenu}
            className="wh-btn-steel min-h-[44px] short:min-h-[40px] px-5 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap"
          >
            {mode === 'menu' ? 'Skip and fly' : 'Back'}
          </button>
        </div>

        {mode === 'menu' && (
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6 items-end pb-2 short:pb-0">
            {menuOrder.map((id, i) =>
              id === 'repair' ? (
                <Fragment key={id}>{repairProp(i + 1)}</Fragment>
              ) : (
                <HangarProp
                  key={id}
                  hotkey={i + 1}
                  title={stations[id].title}
                  detail={stations[id].detail}
                  onClick={() => setMode(id)}
                >
                  <span className="w-[72%] h-[80%]">{stations[id].art}</span>
                </HangarProp>
              )
            )}
          </div>
        )}

        {mode === 'forge' && (
          <div className="flex-1 flex items-center justify-center">
            <div className="hangar-forging w-[min(60vw,320px)] h-[min(34vh,270px)]">
              <AnvilProp />
            </div>
          </div>
        )}

        {mode === 'trade_in' && tradeFrom && (
          <div className="flex-1 flex flex-col justify-center">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 short:gap-3">
              {tradeOffers.map((mod, i) => (
                <ModuleCard
                  key={`${tradeFrom.location}-${tradeFrom.index}-${mod.archetypeId}`}
                  module={mod}
                  hotkey={i + 1}
                  dealIndex={i}
                  sfx="none"
                  missingElement={getMissingElement(
                    mod.archetypeId,
                    tradeInModule(run.barrel, tradeFrom.location, tradeFrom.index, mod.archetypeId),
                    run.relicIds
                  )}
                  onClick={() => {
                    soundEngine.playCraftOrbStrike();
                    onTradeIn(tradeFrom.location, tradeFrom.index, mod.archetypeId);
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {((mode === 'trade_in' && !tradeFrom) || mode === 'move_tune_up') && (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-[min(60vw,320px)] h-[min(34vh,270px)]">{stations[mode].art}</div>
          </div>
        )}

        {mode === 'tune_up' && (
          <div className="flex-1 flex flex-col justify-center">
            <TuneUpSheets
              choices={run.hangarTuneUpChoices}
              armedId={pendingEnchant?.id ?? null}
              onPick={(tu) => {
                if (tu.kind === 'slot_enchant') setPendingEnchant(tu);
                else applyTuneUp(tu);
              }}
            />
          </div>
        )}
      </div>
    </SceneShell>
  );
}
