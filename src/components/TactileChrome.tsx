/**
 * Shared 1930s Tactile Aviation Game UI Primitives
 * (Riveted brass plates, leather flight straps, crimson ribbons, wax seals,
 * Barnaby portrait medallions, and dangling brass relic charms.)
 */
import { Flag, Settings, Shield, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import barnabyPortraitUrl from '../assets/images/barnaby_pilot_portrait_v2_1797019761337.jpg';
import dogPlaneUrl from '../assets/images/dog_barnaby_player_1795831769523.jpg';
import mothPlaneUrl from '../assets/images/plane_alchemist_moth_1798125435508.jpg';
import broadheadPlaneUrl from '../assets/images/plane_iron_broadhead_1798125436656.jpg';
import swiftPlaneUrl from '../assets/images/plane_tesla_swift_1798125436507.jpg';
import mottlePortraitUrl from '../assets/images/portrait_dr_mottle_1798125439092.jpg';
import pippaPortraitUrl from '../assets/images/portrait_pippa_spark_1798125437388.jpg';
import bruiserPortraitUrl from '../assets/images/portrait_sgt_bruiser_1798125437005.jpg';
import { getStarterPlane } from '../game/airframes/starterPlanes';
import { getRelicDef } from '../game/relics/relicCatalog';
import { chromaKeyToTrimmedCanvas } from '../game/sprites';
import type { FlatDefenseProfile, RelicId, RunState, StarterPlaneId } from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';

export const PILOT_PORTRAIT_BY_PLANE: Record<StarterPlaneId, string> = {
  terrier: barnabyPortraitUrl,
  broadhead: bruiserPortraitUrl,
  swift: pippaPortraitUrl,
  moth: mottlePortraitUrl,
};

export const PLANE_SPRITE_BY_PLANE: Record<StarterPlaneId, string> = {
  terrier: dogPlaneUrl,
  broadhead: broadheadPlaneUrl,
  swift: swiftPlaneUrl,
  moth: mothPlaneUrl,
};

const chromaCutoutCache = new Map<string, string>();

function useChromaCutoutUrl(src: string): string | null {
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(
    () => chromaCutoutCache.get(src) ?? null
  );

  useEffect(() => {
    const cached = chromaCutoutCache.get(src);
    if (cached) {
      setCutoutUrl(cached);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const res = chromaKeyToTrimmedCanvas(img, 360);
        if (res) {
          const url = res.trimmed.toDataURL('image/png');
          chromaCutoutCache.set(src, url);
          setCutoutUrl(url);
        }
      } catch {
        // Fallback silently if canvas taint occurs
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return cutoutUrl;
}

/** Four embossed brass rivets anchored cleanly inside the corners of a plate or card. */
export function BrassCornerRivets({ inset = 'inset-1.5' }: { inset?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute ${inset}`}>
      <span className="absolute top-0 left-0 w-2 h-2 rounded-full bg-gradient-to-br from-[#FCE5A2] via-[#C68F34] to-[#59380B] shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
      <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-gradient-to-br from-[#FCE5A2] via-[#C68F34] to-[#59380B] shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
      <span className="absolute bottom-0 left-0 w-2 h-2 rounded-full bg-gradient-to-br from-[#FCE5A2] via-[#C68F34] to-[#59380B] shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
      <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-gradient-to-br from-[#FCE5A2] via-[#C68F34] to-[#59380B] shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
    </div>
  );
}

/** Painted 1930s crimson-and-gold aviation ribbon header for Spoils, Bosses, Bazaar, and Hangar. */
export function CrimsonRibbonBanner({
  kicker,
  title,
  rightContent,
}: {
  kicker?: string;
  title: string;
  rightContent?: React.ReactNode;
}) {
  return (
    <div className="relative flex flex-col items-center text-center gap-1.5 max-w-full">
      <div className="relative inline-flex items-center justify-center max-w-full">
        {/* Left swallowtail */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 46"
          className="hidden sm:block w-7 h-11 -mr-1 shrink-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
        >
          <polygon points="28,4 0,4 8,23 0,42 28,42" fill="#6D1321" stroke="#D9A446" strokeWidth="2" />
        </svg>
        <div className="wh-crimson-ribbon relative px-4 sm:px-9 py-1.5 sm:py-2 rounded-sm max-w-full">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
            {kicker && (
              <span className="hidden md:inline text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#FDE5A6]">
                {kicker}
              </span>
            )}
            <h2 className="font-display text-base sm:text-2xl font-bold tracking-wide text-[#FFF7E4] drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)] leading-tight text-balance sm:whitespace-nowrap">
              {title}
            </h2>
          </div>
        </div>
        {/* Right swallowtail */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 46"
          className="hidden sm:block w-7 h-11 -ml-1 shrink-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
        >
          <polygon points="0,4 28,4 20,23 28,42 0,42" fill="#6D1321" stroke="#D9A446" strokeWidth="2" />
        </svg>
      </div>
      {rightContent && (
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs font-mono-tabular">
          {rightContent}
        </div>
      )}
    </div>
  );
}

/** Embossed wax seal stamp (gold for Fuse to +, crimson for Boss / Alert). */
export function WaxSealStamp({
  label,
  tone = 'gold',
  className = '',
}: {
  label: string;
  tone?: 'gold' | 'crimson';
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[10px] font-mono-tabular font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${
        tone === 'gold' ? 'wh-wax-gold' : 'wh-wax-crimson'
      } ${className}`}
    >
      {label}
    </span>
  );
}

/** Circular brass-rimmed pilot medallion portrait matched to the active starter airframe. */
export function PilotPortraitMedallion({
  planeId = 'terrier',
  sizeClass = 'w-12 h-12',
}: {
  planeId?: StarterPlaneId;
  sizeClass?: string;
}) {
  const plane = getStarterPlane(planeId);
  const portraitSrc = PILOT_PORTRAIT_BY_PLANE[planeId] ?? barnabyPortraitUrl;
  const cropClass =
    planeId === 'terrier'
      ? 'w-full h-full object-cover object-top scale-105'
      : 'w-full h-full object-cover object-center scale-[1.15]';

  return (
    <div
      className={`relative ${sizeClass} rounded-full p-[3px] shrink-0 bg-gradient-to-b from-[#FCE29A] via-[#C38C30] to-[#5E3A0B] shadow-[0_4px_12px_rgba(0,0,0,0.7)]`}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-[#1D150D] ring-1 ring-[#3D2508]">
        <img
          src={portraitSrc}
          alt={plane.pilotName}
          referrerPolicy="no-referrer"
          className={cropClass}
        />
      </div>
    </div>
  );
}

/**
 * Stitched leather & brass top flight strip for Sky Chart and between-fight screens.
 * Mobile-ergonomic: stays compact on phones, supports tap-to-inspect brass Relic charms,
 * and keeps Settings / Abandon at >= 40px touch targets.
 */
export function FlightStripBar({
  run,
  defenseProfile,
  subtitle,
  onOpenSettings,
  onAbandonRun,
}: {
  run: RunState;
  defenseProfile: FlatDefenseProfile;
  subtitle?: string;
  onOpenSettings?: () => void;
  onAbandonRun?: () => void;
}) {
  const [inspectedRelicId, setInspectedRelicId] = useState<RelicId | null>(null);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const plane = getStarterPlane(run.planeId);
  const hullPct =
    defenseProfile.maxHull > 0
      ? Math.max(0, Math.min(100, (run.hull / defenseProfile.maxHull) * 100))
      : 0;
  const inspectedRelic = inspectedRelicId ? getRelicDef(inspectedRelicId) : null;

  return (
    <header className="relative z-20 shrink-0 px-2.5 sm:px-5 wh-safe-top pb-1">
      <div className="max-w-[1260px] mx-auto wh-leather-strap rounded-xl px-2 sm:px-4 py-1.5 sm:py-2 relative">
        <div className="wh-leather-stitch rounded-lg px-2 sm:px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Left: Portrait + Act & Airframe */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <PilotPortraitMedallion
              planeId={run.planeId}
              sizeClass="w-9 h-9 sm:w-12 sm:h-12"
            />
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-base font-bold text-[#FFF6E0] leading-tight truncate max-w-[165px] sm:max-w-none">
                Act {run.act} · {plane.name}
              </div>
              <div className="hidden sm:block text-[11px] font-mono-tabular text-[#E5C996] truncate">
                {subtitle ??
                  (run.ascension > 0
                    ? `Solar Crown Ascension ${run.ascension}`
                    : `Pilot ${plane.pilotName}`)}
              </div>
            </div>
          </div>

          {/* Right controls (kept on row 1 on mobile so they are always easy to reach) */}
          {(onOpenSettings || onAbandonRun) && (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:order-3">
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Open settings"
                  className="wh-btn-steel min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 text-[#F5C563]" />
                  <span className="hidden sm:inline">Settings</span>
                </button>
              )}
              {onAbandonRun &&
                (!confirmAbandon ? (
                  <button
                    type="button"
                    onClick={() => setConfirmAbandon(true)}
                    aria-label="Abandon run"
                    className="wh-btn-steel min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 text-rose-200 cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="w-4 h-4 text-rose-300" />
                    <span className="hidden md:inline">Abandon</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onAbandonRun}
                      className="wh-btn-crimson min-h-[40px] px-2.5 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Confirm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAbandon(false)}
                      className="wh-btn-steel min-h-[40px] px-2.5 py-1.5 rounded-md text-xs cursor-pointer whitespace-nowrap"
                    >
                      Keep
                    </button>
                  </div>
                ))}
            </div>
          )}

          {/* Center: Enamel Hull Bar, Shield, Brass Scrip, and Tap/Hover Relic Charms */}
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 sm:gap-4 sm:order-2">
            {/* Crimson Enamel Hull Bar + Scrip */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative w-28 sm:w-40 h-5 rounded-sm bg-[#21120D] border-2 border-[#C7943A] overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]">
                <div
                  className="h-full wh-enamel-hull transition-[width] duration-150"
                  style={{ width: `${hullPct}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-center text-[10.5px] sm:text-[11px] font-mono-tabular font-bold text-[#FFF8EA] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  Hull {run.hull}/{defenseProfile.maxHull}
                </div>
              </div>
              {defenseProfile.startShield > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-semibold text-sky-300 whitespace-nowrap">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{defenseProfile.startShield}</span>
                </span>
              )}

              {/* Brass Scrip Coins */}
              <div className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md bg-[#1D1209] border border-[#D4A048]/65 text-xs sm:text-sm font-mono-tabular font-bold text-[#F7CA68] shadow-[inset_0_2px_4px_rgba(0,0,0,0.7)] whitespace-nowrap">
                <BrassScripIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{run.brassScrip}</span>
              </div>
            </div>

            {/* Hanging Brass Relic Charms (scrollable on narrow phones, tap or hover to inspect) */}
            {run.relicIds.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto hangar-scroll py-0.5 max-w-[46vw] sm:max-w-none">
                {run.relicIds.slice(0, 8).map((rid) => {
                  const def = getRelicDef(rid);
                  const isActive = inspectedRelicId === rid;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() =>
                        setInspectedRelicId((prev) => (prev === rid ? null : rid))
                      }
                      onMouseEnter={() => setInspectedRelicId(rid)}
                      onMouseLeave={() =>
                        setInspectedRelicId((prev) => (prev === rid ? null : prev))
                      }
                      title={`${def.name}: ${def.summary}`}
                      aria-label={`${def.name}: ${def.summary}`}
                      aria-expanded={isActive}
                      className={`shrink-0 relative w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-b from-[#E5B85B] via-[#A97626] to-[#5B3B0D] border shadow-[0_2px_5px_rgba(0,0,0,0.65)] transition-transform cursor-pointer ${
                        isActive
                          ? 'border-white ring-2 ring-[#FDE047] scale-105'
                          : 'border-[#FCE19D] hover:-translate-y-0.5'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/40"
                        style={{ backgroundColor: def.accentColor }}
                      />
                    </button>
                  );
                })}
                {run.relicIds.length > 8 && (
                  <span className="text-[11px] font-mono-tabular font-bold text-[#F5C563] shrink-0">
                    +{run.relicIds.length - 8}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Centered Mobile-Safe Parchment Relic Inspection Plaque */}
        {inspectedRelic && (
          <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-40 w-[min(92vw,320px)] wh-parchment-card rounded-xl px-3.5 py-2.5 text-left">
            <div className="flex items-start justify-between gap-2">
              <div className="font-display text-sm font-bold text-[#2B190B]">
                {inspectedRelic.name}
              </div>
              <button
                type="button"
                onClick={() => setInspectedRelicId(null)}
                aria-label="Close relic description"
                className="sm:hidden p-1 -m-1 text-[#5E3A12] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#442B14] leading-snug mt-0.5">
              {inspectedRelic.summary}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * Hand-crafted painted biplane diorama preview for the Aerodrome Hangar turntable.
 * Displays each airframe's bespoke chroma-keyed gouache biplane & pilot medallion.
 */
export function HangarPlaneTurntable({
  planeId,
  accentColor,
}: {
  planeId: StarterPlaneId;
  accentColor: string;
}) {
  const plane = getStarterPlane(planeId);
  const rawSpriteSrc = PLANE_SPRITE_BY_PLANE[planeId] ?? dogPlaneUrl;
  const cutoutUrl = useChromaCutoutUrl(rawSpriteSrc);

  return (
    <div className="relative flex flex-col items-center justify-center pointer-events-none select-none">
      {/* Warm golden floor spotlight glow */}
      <div
        aria-hidden="true"
        className="absolute -bottom-3 w-44 sm:w-56 h-10 sm:h-12 rounded-full blur-xl opacity-65"
        style={{ background: `radial-gradient(circle, ${accentColor}99 0%, transparent 72%)` }}
      />
      {/* Painted Plane + Pilot Medallion Standee */}
      <div className="relative flex items-end justify-center gap-3">
        <div className="relative w-36 h-36 sm:w-54 sm:h-54 rounded-full p-1.5 sm:p-2 bg-gradient-to-b from-[#E5B85C]/90 via-[#8E6120]/90 to-[#3E260A]/95 shadow-[0_14px_30px_rgba(0,0,0,0.75)] ring-2 ring-[#FCE19D]/70">
          <div
            className="w-full h-full rounded-full overflow-hidden relative flex items-center justify-center p-4 sm:p-6"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${accentColor}38 0%, #24160B 66%, #120A05 100%)`,
            }}
          >
            {/* Subtle wooden turntable compass rings */}
            <div
              aria-hidden="true"
              className="absolute inset-2.5 rounded-full border border-[#F5CC72]/25 pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-6 rounded-full border border-dashed border-[#F5CC72]/20 pointer-events-none"
            />
            {cutoutUrl && (
              <img
                src={cutoutUrl}
                alt={`${plane.name} top-down biplane illustration`}
                referrerPolicy="no-referrer"
                className="relative z-10 w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)] hangar-engine-hum"
              />
            )}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, transparent 58%, rgba(14, 8, 4, 0.55) 100%)',
              }}
            />
          </div>
          {/* Pilot portrait medallion pinned on rim */}
          <div className="absolute -bottom-1.5 -right-1.5 sm:-bottom-2 sm:-right-2 z-20">
            <PilotPortraitMedallion
              planeId={planeId}
              sizeClass="w-12 h-12 sm:w-16 sm:h-16"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
