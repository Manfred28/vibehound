import { ArrowLeft, ChevronLeft, ChevronRight, Lock, PlaneTakeoff, Shield, Wind } from 'lucide-react';
import { useState } from 'react';
import {
  ALL_STARTER_PLANE_IDS,
  STARTER_PLANES,
} from '../game/airframes/starterPlanes';
import { SOLAR_CROWN_ASCENSIONS } from '../game/meta/metaProgression';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { AscensionLevel, MetaSaveState, StarterPlaneId } from '../game/types';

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
    <div className="relative w-full h-full flex flex-col bg-[#0B111E] text-[#FAF2E2] select-none overflow-hidden">
      {/* Subtle twilight aviation backdrop gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 18%, rgba(212, 160, 72, 0.14), transparent 52%), linear-gradient(180deg, #0D1525 0%, #090E19 100%)',
        }}
      />

      {/* Top Header */}
      <header className="relative z-10 shrink-0 px-6 sm:px-10 py-4 border-b border-[#D4A048]/30 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="wh-btn-steel min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Title</span>
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#FAF2E2] leading-tight">
              Choose Your Airframe
            </h1>
            <p className="text-xs text-[#9AA5B8]">
              3-Act Sky Chart · One Evolving Barrel ·{' '}
              {meta.pack1Unlocked ? 'Pack 1 Ordnance Unlocked' : 'Defeat 2 Bosses to Unlock Pack 1 Ordnance'}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-xs font-mono-tabular text-[#CBD5E1]">
          <span>Runs {meta.totalRuns}</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Wins {meta.totalWins}</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Bosses {meta.totalBossesDefeated}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-6 sm:px-10 py-6">
        <div className="max-w-[1040px] mx-auto space-y-6">
          {/* 4 Starter Plane Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ALL_STARTER_PLANE_IDS.map((id) => {
              const plane = STARTER_PLANES[id];
              const unlocked = isPlaneUnlocked(id);
              const isSelected = selectedPlane === id;
              const relic = getRelicDef(plane.starterRelicId);

              return (
                <button
                  key={id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && setSelectedPlane(id)}
                  className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-4 ${
                    !unlocked
                      ? 'bg-[#0F1420]/60 border-[#222B3D] opacity-65 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#171E2E] border-[#F5C563] ring-1 ring-[#F5C563]/80 cursor-pointer'
                        : 'bg-[#111827] border-[#2A364B] hover:border-[#D4A048]/70 cursor-pointer'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-display text-base font-bold leading-snug"
                        style={{ color: unlocked ? plane.accentColor : '#94A3B8' }}
                      >
                        {plane.name}
                      </span>
                      {!unlocked && <Lock className="w-4 h-4 text-[#94A3B8] shrink-0" />}
                    </div>

                    <div className="text-xs text-[#9AA5B8] font-mono-tabular">
                      Pilot: {plane.pilotName}
                    </div>

                    <p className="text-xs text-[#DCE3EE] leading-relaxed">
                      {unlocked ? plane.tagline : plane.unlockRequirementText}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-[#222D40] text-xs">
                    <div className="flex items-center justify-between font-mono-tabular text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-rose-300" />
                        <span>{plane.maxHull} Hull</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Wind className="w-3.5 h-3.5 text-sky-300" />
                        <span>
                          {plane.dashCharges}× Roll · {plane.dashCooldownSec}s
                        </span>
                      </span>
                    </div>

                    <div className="text-[11px] text-[#9AA5B8] leading-snug">
                      <span className="text-[#F5C563] font-semibold">Barrel:</span>{' '}
                      {plane.startingModules
                        .map((mId) => MODULE_BLUEPRINTS[mId].name)
                        .join(' + ')}
                    </div>

                    <div className="text-[11px] text-[#9AA5B8] leading-snug">
                      <span className="text-emerald-300 font-semibold">Relic:</span>{' '}
                      {relic.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Loadout Summary + Solar Crown Ascension Selector */}
          <div className="rounded-xl bg-[#111827] border border-[#D4A048]/35 p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-mono-tabular text-[#F5C563]">
                {activePlane.name} · Starter Relic: {activeRelic.name}
              </div>
              <p className="text-sm text-[#FAF2E2] leading-snug">
                {activeRelic.summary}
              </p>
              <div className="text-xs text-[#9AA5B8] font-mono-tabular pt-1">
                Starts with 4 Barrel Slots · +2 after Act I Boss · +2 after Act II Boss
              </div>
            </div>

            {/* Solar Crown Ascension Stepper */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
              <div className="space-y-1">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8]">
                  Solar Crown Ascension (Max {meta.maxUnlockedAscension})
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={ascension <= 0}
                    onClick={() =>
                      setAscension((prev) => Math.max(0, prev - 1) as AscensionLevel)
                    }
                    aria-label="Decrease Ascension rank"
                    className="wh-btn-steel w-8 h-8 rounded-md inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono-tabular text-sm font-bold text-[#F5C563] min-w-[78px] text-center">
                    Rank {ascension}
                  </span>
                  <button
                    type="button"
                    disabled={ascension >= meta.maxUnlockedAscension}
                    onClick={() =>
                      setAscension((prev) =>
                        Math.min(meta.maxUnlockedAscension, prev + 1) as AscensionLevel
                      )
                    }
                    aria-label="Increase Ascension rank"
                    className="wh-btn-steel w-8 h-8 rounded-md inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-[11px] text-[#CBD5E1] max-w-[260px]">
                  {ascMeta.summary}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLaunchRun(selectedPlane, ascension)}
                className="wh-btn-brass min-h-[50px] px-7 py-3 rounded-lg font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <PlaneTakeoff className="w-4 h-4 text-[#231405]" />
                <span>Launch Sortie</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
