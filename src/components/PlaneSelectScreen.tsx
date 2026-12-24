import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  PlaneTakeoff,
  Shield,
  Wind,
} from 'lucide-react';
import { useState } from 'react';
import aerodromeHangarBg from '../assets/images/ui_bg_aerodrome_hangar_1798115713764.jpg';
import {
  ALL_STARTER_PLANE_IDS,
  STARTER_PLANES,
} from '../game/airframes/starterPlanes';
import { SOLAR_CROWN_ASCENSIONS } from '../game/meta/metaProgression';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { AscensionLevel, MetaSaveState, StarterPlaneId } from '../game/types';
import { ItemTypeIcon } from './ItemTypeIcon';
import {
  BrassCornerRivets,
  HangarPlaneTurntable,
  PilotPortraitMedallion,
} from './TactileChrome';

interface PlaneSelectScreenProps {
  meta: MetaSaveState;
  onLaunchRun: (planeId: StarterPlaneId, ascension: AscensionLevel) => void;
  onBack: () => void;
}

export function PlaneSelectScreen({
  meta,
  onLaunchRun,
  onBack,
}: PlaneSelectScreenProps) {
  const [selectedPlane, setSelectedPlane] = useState<StarterPlaneId>('terrier');
  const [ascension, setAscension] = useState<AscensionLevel>(0);

  const isPlaneUnlocked = (id: StarterPlaneId): boolean =>
    id !== 'moth' || meta.mothUnlocked;

  const activePlane = STARTER_PLANES[selectedPlane];
  const activeRelic = getRelicDef(activePlane.starterRelicId);
  const ascMeta = SOLAR_CROWN_ASCENSIONS[ascension];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#1A1008] text-[#FAF2E2] select-none overflow-hidden">
      {/* Golden-Hour 1930s Wooden Aerodrome Hangar Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={aerodromeHangarBg}
          alt="Sunlit 1930s wooden aircraft hangar with a circular timber turntable"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(22, 13, 6, 0.78) 0%, rgba(22, 13, 6, 0.44) 44%, rgba(22, 13, 6, 0.25) 75%, rgba(22, 13, 6, 0.62) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(18, 10, 4, 0.62) 0%, transparent 22%, transparent 74%, rgba(16, 9, 4, 0.82) 100%)',
          }}
        />
      </div>

      {/* Top Hangar Header Strip */}
      <header className="relative z-10 shrink-0 px-3 sm:px-8 wh-safe-top pb-1.5 sm:pb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="wh-btn-steel min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F5C563]" />
            <span>Title</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-3xl font-bold text-[#FFF6E0] drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)] leading-tight truncate">
              Aerodrome Hangar
            </h1>
            <p className="hidden sm:block text-xs text-[#E8CFA1] font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              3-Act Sky Chart · One Evolving Barrel ·{' '}
              {meta.pack1Unlocked
                ? 'Pack 1 Frost & Acid Ordnance Unlocked'
                : 'Defeat 2 Bosses to Unlock Pack 1 Ordnance'}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-[#1F130A]/82 border border-[#C6923A]/60 text-xs font-mono-tabular text-[#F2DFB8] shadow-md">
          <span>Runs {meta.totalRuns}</span>
          <span aria-hidden="true" className="text-[#8E6526]">·</span>
          <span>Wins {meta.totalWins}</span>
          <span aria-hidden="true" className="text-[#8E6526]">·</span>
          <span>Bosses {meta.totalBossesDefeated}</span>
        </div>
      </header>

      {/* Main Diegetic Hangar Stage (items-start on mobile so vertical scroll never clips the top) */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 py-2 sm:py-3 wh-safe-bottom flex items-start lg:items-center">
        <div className="w-full max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-center pb-4 lg:pb-0">
          {/* LEFT: 4 Stitched Leather Pilot Dossier Tabs (2x2 compact grid on phones, vertical stack on desktop) */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-2 sm:gap-2.5">
            {ALL_STARTER_PLANE_IDS.map((id) => {
              const plane = STARTER_PLANES[id];
              const unlocked = isPlaneUnlocked(id);
              const isSelected = selectedPlane === id;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && setSelectedPlane(id)}
                  className={`w-full text-left wh-leather-strap rounded-xl p-1 sm:p-1.5 transition-all relative ${
                    !unlocked
                      ? 'opacity-70 cursor-not-allowed grayscale-[30%]'
                      : isSelected
                        ? 'ring-2 ring-[#FCE09B] lg:translate-x-1.5 brightness-115 cursor-pointer shadow-[0_0_24px_rgba(245,197,99,0.4)]'
                        : 'lg:hover:translate-x-1 hover:brightness-108 cursor-pointer'
                  }`}
                >
                  <div className="wh-leather-stitch rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3">
                    {unlocked ? (
                      <div
                        className="w-9 h-9 sm:w-11 sm:h-11 rounded-full shrink-0 flex items-center justify-center border-2 border-[#F5CC72] shadow-inner"
                        style={{
                          background: `radial-gradient(circle at 35% 30%, ${plane.accentColor}, #2B180A 90%)`,
                        }}
                      >
                        {id === 'terrier' ? (
                          <PilotPortraitMedallion sizeClass="w-8 h-8 sm:w-10 sm:h-10" />
                        ) : (
                          <PlaneTakeoff className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFF8EA] drop-shadow" />
                        )}
                      </div>
                    ) : (
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full shrink-0 flex items-center justify-center wh-brass-dial text-[#2B1705]">
                        <Lock className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-xs sm:text-base font-bold text-[#FFF6E0] truncate">
                          {plane.name}
                        </span>
                        {unlocked && (
                          <span className="hidden sm:inline text-[11px] font-mono-tabular font-bold text-[#F5CB72] shrink-0">
                            {plane.maxHull} HP
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-mono-tabular text-[#D9BC8A] truncate">
                        {unlocked
                          ? `${plane.maxHull} HP · ${plane.dashCharges} Roll`
                          : 'Win 1 Run'}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* CENTER: Slanted Mahogany Aviator Clipboard with Blueprint & Specs */}
          <div className="lg:col-span-4">
            <div className="wh-clipboard rounded-2xl p-3 pt-5 relative">
              {/* Silver/Brass Clipboard Spring Clip */}
              <div
                aria-hidden="true"
                className="absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 rounded-md bg-gradient-to-b from-[#E7E2D8] via-[#B4ACA0] to-[#6E675D] border border-[#FFFBF0]/60 shadow-md flex items-center justify-center"
              >
                <span className="w-10 h-1.5 rounded-full bg-[#3D352B]" />
              </div>

              <div className="wh-parchment-card rounded-xl p-4 space-y-3.5 relative">
                <BrassCornerRivets inset="inset-1.5" />

                {/* Cyanotype Blueprint Header */}
                <div className="wh-blueprint-sheet rounded-lg p-3 text-[#E6F4FF]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-bold text-white">
                      {activePlane.name}
                    </span>
                    <span className="text-[10.5px] font-mono-tabular text-sky-200 uppercase">
                      Mark {selectedPlane === 'terrier' ? 'I' : selectedPlane === 'swift' ? 'II' : selectedPlane === 'broadhead' ? 'III' : 'IV'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-sky-100/90 leading-snug">
                    {activePlane.tagline}
                  </p>
                </div>

                {/* Tactile Airframe Spec Dials */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#E4D1A5]/80 border border-[#9B6E2A]/55 py-2 px-1">
                    <div className="text-[10px] font-mono-tabular uppercase font-bold text-[#6E4514]">
                      Hull
                    </div>
                    <div className="font-display text-lg font-bold text-[#8E1724] leading-tight">
                      {activePlane.maxHull}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#E4D1A5]/80 border border-[#9B6E2A]/55 py-2 px-1">
                    <div className="text-[10px] font-mono-tabular uppercase font-bold text-[#6E4514]">
                      Roll
                    </div>
                    <div className="font-display text-lg font-bold text-[#1D4E7A] leading-tight inline-flex items-center gap-1">
                      <Wind className="w-4 h-4" />
                      <span>{activePlane.dashCharges}</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#E4D1A5]/80 border border-[#9B6E2A]/55 py-2 px-1">
                    <div className="text-[10px] font-mono-tabular uppercase font-bold text-[#6E4514]">
                      Speed
                    </div>
                    <div className="font-display text-lg font-bold text-[#19543D] leading-tight inline-flex items-center gap-1">
                      <Shield className="w-4 h-4" />
                      <span>{Math.round(activePlane.speedMult * 100)}%</span>
                    </div>
                  </div>
                </div>

                {/* Starting Ordnance Chambers */}
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-mono-tabular uppercase font-bold text-[#6E4514]">
                    Starting Barrel (4 Slots)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activePlane.startingModules.map((modId, i) => {
                      const bp = MODULE_BLUEPRINTS[modId];
                      return (
                        <span
                          key={`${modId}-${i}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2A1B0E] border border-[#B88735] text-[11px] font-semibold text-[#FFF4DC]"
                        >
                          <ItemTypeIcon kind={bp.kind} className="w-3.5 h-3.5 text-[#F5C563]" />
                          <span>{bp.name}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Signature Trait & Starter Relic */}
                <div className="pt-2 border-t border-[#9B6E2A]/40 space-y-1.5 text-xs">
                  <div>
                    <span className="font-bold text-[#5E380E]">Airframe Spec: </span>
                    <span className="text-[#2D1A0B]">
                      {activePlane.heavyRoll
                        ? `Heavy Roll clears up to 3 nearby enemy shells (${activePlane.dashCooldownSec.toFixed(2)}s CD)`
                        : `${activePlane.dashCharges} Barrel-Roll charge${activePlane.dashCharges > 1 ? 's' : ''} · ${activePlane.dashCooldownSec.toFixed(2)}s cooldown`}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-[#5E380E]">Relic · {activeRelic.name}: </span>
                    <span className="text-[#2D1A0B]">{activeRelic.summary}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Sunlit Turntable Plane Showcase + Ascension Dial & Ignition Button */}
          <div className="lg:col-span-4 flex flex-col items-center justify-between gap-6">
            {/* Plane & Barnaby on the Turntable */}
            <div className="py-2">
              <HangarPlaneTurntable
                planeId={selectedPlane}
                accentColor={activePlane.accentColor}
              />
            </div>

            {/* Cockpit Launch Console: Rotary Ascension Dial + Crimson Ignition Button */}
            <div className="w-full wh-walnut-panel rounded-2xl p-4 relative space-y-3.5">
              <BrassCornerRivets inset="inset-1.5" />

              {/* Rotary Solar Crown Ascension Dial */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono-tabular uppercase font-bold text-[#F5CB72]">
                    Solar Crown Ascension
                  </div>
                  <div className="text-xs text-[#E8D5B4] leading-snug">
                    {ascMeta.title} — {ascMeta.summary}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={ascension <= 0}
                    onClick={() =>
                      setAscension((a) => Math.max(0, a - 1) as AscensionLevel)
                    }
                    aria-label="Decrease Ascension"
                    className="wh-btn-steel w-11 h-11 rounded-md flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center font-mono-tabular text-base font-black text-[#221204]">
                    {ascension}
                  </div>
                  <button
                    type="button"
                    disabled={ascension >= meta.maxUnlockedAscension}
                    onClick={() =>
                      setAscension(
                        (a) =>
                          Math.min(
                            meta.maxUnlockedAscension,
                            a + 1
                          ) as AscensionLevel
                      )
                    }
                    aria-label="Increase Ascension"
                    className="wh-btn-steel w-11 h-11 rounded-md flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Chunky Crimson Cockpit Ignition Launch Button */}
              <button
                type="button"
                onClick={() => onLaunchRun(selectedPlane, ascension)}
                className="wh-ignition-btn w-full min-h-[54px] px-6 py-3 rounded-xl font-display text-lg font-bold tracking-wide inline-flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <PlaneTakeoff className="w-5 h-5" />
                <span>Launch Sortie</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
