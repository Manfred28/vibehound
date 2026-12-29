import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { useState } from 'react';
import aerodromeHangarBg from '../assets/images/ui_bg_aerodrome_hangar_1798115713764.jpg';
import {
  ALL_STARTER_PLANE_IDS,
  STARTER_PLANES,
} from '../game/airframes/starterPlanes';
import { getPilotPage, isPilotUnlocked } from '../game/meta/chartPages';
import { SOLAR_CROWN_ASCENSIONS } from '../game/ascension';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { PILOT_MOTTO } from '../game/pilotRadio';
import { getRelicDef } from '../game/relics/relicCatalog';
import type { AscensionLevel, MetaSaveState, StarterPlaneId } from '../game/types';
import { ModuleIcon, RelicCharm } from './ModuleIcon';
import { PlaneFigure } from './PlaneFigure';
import { RunHistoryModal } from './RunHistoryLedger';
import {
  BrassCornerRivets,
  PilotPortraitMedallion,
  PILOT_PORTRAIT_BY_PLANE,
} from './TactileChrome';
import { RuleText } from './Term';
import { ToggleSwitch } from './ToggleSwitch';

interface PlaneSelectScreenProps {
  meta: MetaSaveState;
  onLaunchRun: (planeId: StarterPlaneId, ascension: AscensionLevel, chillMode: boolean) => void;
  onBack: () => void;
  onOpenSettings: () => void;
}

function Spec({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div>
      <div className="font-display text-3xl short:text-xl font-bold leading-none" style={{ color: tint }}>
        {value}
      </div>
      <div className="text-xs font-semibold text-[#5E3A12]">{label}</div>
    </div>
  );
}

export function PlaneSelectScreen({
  meta,
  onLaunchRun,
  onBack,
  onOpenSettings,
}: PlaneSelectScreenProps) {
  const [selectedPlane, setSelectedPlane] = useState<StarterPlaneId>(meta.lastPlaneId);
  const [ascension, setAscension] = useState<AscensionLevel>(
    meta.ascensionByPlane[meta.lastPlaneId] ?? 0
  );
  const [chillMode, setChillMode] = useState<boolean>(Boolean(meta.chillMode));
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const selectPlane = (id: StarterPlaneId) => {
    setSelectedPlane(id);
    setAscension(meta.ascensionByPlane[id] ?? 0);
  };

  const activePlane = STARTER_PLANES[selectedPlane];
  const activeRelic = getRelicDef(activePlane.starterRelicId);
  const effectiveAscension: AscensionLevel = chillMode ? 0 : ascension;
  const ascMeta = SOLAR_CROWN_ASCENSIONS[effectiveAscension];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#1A1008] text-[#FAF2E2] select-none overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <img
          src={aerodromeHangarBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[70%_60%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(95deg,rgba(22,13,6,0.66)_0%,rgba(22,13,6,0.25)_42%,transparent_62%)]" />
      </div>

      <header className="relative z-10 shrink-0 px-3 sm:px-8 wh-safe-top pb-1 flex items-center justify-between gap-3">
        <h1 className="font-display text-xl sm:text-4xl short:text-xl font-bold text-[#FFF1CE] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          Choose your plane
        </h1>
        <div className="flex gap-2 shrink-0">
          {[
            { label: 'Back', onClick: onBack },
            { label: 'Ledger', onClick: () => setLedgerOpen(true) },
            { label: 'Settings', onClick: onOpenSettings },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={b.onClick}
              className="wh-btn-steel min-h-[44px] short:min-h-[40px] px-4 rounded-lg text-sm font-bold cursor-pointer"
            >
              {b.label}
            </button>
          ))}
        </div>
      </header>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-8 pb-3 wh-safe-bottom">
        <div className="min-h-full max-w-[1280px] mx-auto flex flex-col-reverse sm:grid sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-4 sm:gap-8 short:gap-4 sm:items-center">
          <div className="space-y-3 sm:space-y-5 short:space-y-2">
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {ALL_STARTER_PLANE_IDS.map((id, i) => {
                const unlocked = isPilotUnlocked(meta, id);
                const isSelected = selectedPlane === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!unlocked}
                    data-hotkey={i + 1}
                    aria-pressed={isSelected}
                    onClick={() => selectPlane(id)}
                    className={`group flex flex-col items-center gap-1 transition-transform ${
                      isSelected ? 'scale-105' : 'hover:-translate-y-1'
                    } ${unlocked ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                  >
                    {unlocked ? (
                      <span className={`rounded-lg ${isSelected ? 'ring-4 ring-[#FFD34D]' : 'brightness-75 group-hover:brightness-100'}`}>
                        <PilotPortraitMedallion
                          planeId={id}
                          sizeClass="w-16 h-16 sm:w-20 sm:h-20 short:w-12 short:h-12"
                        />
                      </span>
                    ) : (
                      <span className="w-16 h-16 sm:w-20 sm:h-20 short:w-12 short:h-12 rounded-lg wh-brass-dial text-[#2B1705] flex items-center justify-center">
                        <Lock className="w-7 h-7 short:w-5 short:h-5" />
                      </span>
                    )}
                    <span className="font-display text-[13px] sm:text-sm short:text-xs font-bold text-center leading-tight text-[#FFF6E0] drop-shadow-[0_1px_3px_rgba(0,0,0,1)]">
                      {unlocked ? STARTER_PLANES[id].pilotName : (getPilotPage(id)?.title ?? 'Locked')}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              key={selectedPlane}
              className="page-turn wh-parchment-card relative rounded-xl p-4 sm:p-6 short:p-3 space-y-3 sm:space-y-4 short:space-y-1.5 text-[#2B180A]"
            >
              <BrassCornerRivets inset="inset-1.5" />
              <div className="flex items-start gap-4 sm:gap-5 short:gap-3">
                <figure className="shrink-0 -rotate-3 p-1.5 pb-2 short:p-1 bg-[#FBF5E4] shadow-[0_3px_8px_rgba(43,22,6,0.45)]">
                  <img
                    src={PILOT_PORTRAIT_BY_PLANE[selectedPlane]}
                    alt={activePlane.pilotName}
                    decoding="sync"
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 sm:w-32 sm:h-32 short:w-14 short:h-14 object-cover object-top"
                  />
                </figure>
                <div className="min-w-0 space-y-1 sm:space-y-1.5 short:space-y-0">
                  <h2 className="font-display text-2xl sm:text-3xl short:text-lg font-bold leading-tight">
                    {activePlane.name}
                  </h2>
                  <p className="italic text-sm short:text-xs leading-snug text-[#6B3A12]">
                    “{PILOT_MOTTO[selectedPlane]}”
                  </p>
                  <p className="short:hidden text-sm sm:text-base font-semibold leading-snug">{activePlane.tagline}</p>
                </div>
              </div>
              <div className="flex gap-8">
                <Spec label="Hull" value={String(activePlane.maxHull)} tint="#8E1724" />
                <Spec
                  label={activePlane.heavyRoll ? 'Heavy rolls' : activePlane.dashCharges > 1 ? 'Rolls' : 'Roll'}
                  value={String(activePlane.dashCharges)}
                  tint="#1D4E7A"
                />
                <Spec label="Roll recharge" value={`${activePlane.dashCooldownSec.toFixed(2)}s`} tint="#1D4E7A" />
                <Spec label="Speed" value={`${Math.round(activePlane.speedMult * 100)}%`} tint="#19543D" />
              </div>
              {activePlane.heavyRoll && (
                <p className="hidden short:block text-xs leading-snug">
                  A heavy roll also clears up to 3 nearby enemy shells.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {activePlane.startingModules.map((modId, i) => (
                  <span
                    key={`${modId}-${i}`}
                    className="wh-chamber-bore inline-flex items-center gap-2 pl-2 pr-3 py-1.5 short:py-0.5 rounded-lg border-2 border-[#B88735] text-sm short:text-xs font-bold text-[#FFF4DC]"
                  >
                    <ModuleIcon id={modId} className="w-6 h-6 short:w-5 short:h-5" />
                    {MODULE_BLUEPRINTS[modId].name}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <RelicCharm id={activeRelic.id} className="w-11 h-11 short:w-8 short:h-8" />
                <p className="text-[13px] sm:text-sm short:text-xs leading-snug">
                  <strong>{activeRelic.name}.</strong> <RuleText text={activeRelic.summary} />
                </p>
              </div>
            </div>
          </div>

          {/* The plane itself, standing on the painted turntable */}
          <div className="flex flex-col items-center gap-3 sm:self-stretch sm:justify-end">
            <div className="relative w-full flex-1 min-h-[200px] sm:min-h-0 flex items-end justify-center">
              <span className="absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[62%] h-[12%] rounded-[50%] bg-black/55 blur-md" />
              <PlaneFigure
                key={selectedPlane}
                planeId={selectedPlane}
                fit="height"
                alt={`${activePlane.name} on the turntable`}
                className="plane-roll-in h-[200px] sm:h-[min(52vh,500px)] short:h-[190px]"
              />
            </div>

            <div className="w-full max-w-[520px] flex flex-col gap-2.5 short:gap-1.5">
              {meta.maxUnlockedAscension > 0 && (
                <div
                  className={`wh-walnut-panel rounded-xl px-3 py-2 short:py-1 flex items-center gap-3 transition-opacity ${
                    chillMode ? 'opacity-70' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={chillMode || ascension <= 0}
                    onClick={() => setAscension((a) => Math.max(0, a - 1) as AscensionLevel)}
                    aria-label="Lower Altitude"
                    className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center text-[#241304] disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <p aria-live="polite" className="flex-1 min-w-0 text-center text-[13px] leading-snug text-[#EBDCC0]">
                    <strong className="block font-display text-base text-[#FFE3A0]">
                      Altitude {effectiveAscension}: {ascMeta.title}
                    </strong>
                    <span className="short:hidden">
                      {chillMode
                        ? 'Altitude modifiers are off while Chill Mode is on.'
                        : ascMeta.summary}
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={chillMode || ascension >= meta.maxUnlockedAscension}
                    onClick={() =>
                      setAscension((a) => Math.min(meta.maxUnlockedAscension, a + 1) as AscensionLevel)
                    }
                    aria-label="Raise Altitude"
                    className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center text-[#241304] disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </div>
              )}
              <div className="wh-walnut-panel rounded-xl px-3.5 py-2 short:py-1 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base font-bold text-[#FFE3A0] leading-tight">
                    Chill Mode
                    <span className="ml-2 font-sans text-xs font-semibold text-[#9CD8FF]">
                      {chillMode ? 'On' : 'Off'}
                    </span>
                  </div>
                  <p className="short:hidden text-xs leading-snug text-[#EBDCC0]">
                    Flies at Altitude 0 with calmer enemy fire, fewer bullets on screen, and slightly easier bosses. Does not unlock higher Altitudes.
                  </p>
                </div>
                <ToggleSwitch
                  checked={chillMode}
                  onToggle={() => setChillMode((v) => !v)}
                  ariaLabel="Toggle Chill Mode"
                  tone="sky"
                  size="sm"
                />
              </div>
              <button
                type="button"
                onClick={() => onLaunchRun(selectedPlane, effectiveAscension, chillMode)}
                className="wh-ignition-btn w-full min-h-[58px] short:min-h-[44px] rounded-xl font-display text-2xl short:text-lg font-bold cursor-pointer"
              >
                {chillMode ? 'Launch Chill Sortie' : 'Launch Sortie'}
              </button>
            </div>
          </div>
        </div>
      </main>
      {ledgerOpen && <RunHistoryModal meta={meta} onClose={() => setLedgerOpen(false)} />}
    </div>
  );
}
