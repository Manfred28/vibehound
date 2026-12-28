import { useEffect, useState, type ReactNode } from 'react';
import type { ModuleItem } from '../game/types';
import { soundEngine } from '../game/audio';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import { ModuleIcon } from './ModuleIcon';
import { BrassCornerRivets, WaxSealStamp } from './TactileChrome';
import { GlossaryText } from './Term';

/** Full-screen painted place with the barrel rack pinned underneath. */
export function SceneShell({
  backdropUrl,
  backdropClass = 'object-center',
  shade,
  dock,
  children,
}: {
  backdropUrl: string;
  backdropClass?: string;
  /** CSS background laid over the painting. Keep it light: the painting is the scene. */
  shade: string;
  dock: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      data-ui-layer=""
      className="fixed inset-0 z-30 flex flex-col bg-[#160E08] text-[#FAF2E2] select-none overflow-hidden"
    >
      <div className="relative flex-1 min-h-0">
        <div className="pointer-events-none absolute inset-0">
          <img
            src={backdropUrl}
            alt=""
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${backdropClass}`}
          />
          <div className="absolute inset-0" style={{ background: shade }} />
        </div>
        <div className="relative h-full overflow-y-auto hangar-scroll px-3 sm:px-8 pb-3 wh-safe-top">
          {children}
        </div>
      </div>
      <div className="relative z-20 shrink-0">{dock}</div>
    </div>
  );
}

/** A module on parchment. Used by the spoils crate and the Baron's counter. */
export function ModuleCard({
  module: mod,
  fuseNote,
  recommended = false,
  missingElement,
  upgraded = false,
  hotkey,
  dealIndex,
  dimmed = false,
  slamming = false,
  disabled = false,
  compact = false,
  footer,
  sfx,
  onClick,
}: {
  module: ModuleItem;
  /** Set when picking this fuses with an owned copy, e.g. "Upgrades Chamber 2". */
  fuseNote?: string;
  /** Set on the recommended card of a rerolled crate. */
  recommended?: boolean;
  /** The element this payoff still waits for. */
  missingElement?: string | null;
  /** Show the + version's text. */
  upgraded?: boolean;
  hotkey?: number;
  /** Position in the deal; leaves the card still when omitted. */
  dealIndex?: number;
  dimmed?: boolean;
  slamming?: boolean;
  disabled?: boolean;
  compact?: boolean;
  footer?: ReactNode;
  sfx?: 'none';
  onClick: () => void;
}) {
  const bp = MODULE_BLUEPRINTS[mod.archetypeId];
  const isUpgradedView = upgraded || mod.upgraded;
  const reloadSec =
    bp.kind === 'projectile' && bp.fireIntervalSec
      ? ((isUpgradedView ? bp.upgradedFireIntervalSec : bp.fireIntervalSec) ?? bp.fireIntervalSec)
      : null;
  return (
    <div
      className={dealIndex === undefined ? 'h-full' : 'card-deal h-full'}
      style={dealIndex === undefined ? undefined : { animationDelay: `${120 + dealIndex * 110}ms` }}
    >
      <button
        type="button"
        disabled={disabled}
        data-hotkey={hotkey}
        data-sfx={sfx}
        onClick={onClick}
        className={`wh-parchment-card ${bp.rare ? 'wh-rare-card' : ''} relative w-full h-full text-left rounded-xl flex flex-col ${
          compact ? 'p-3 short:p-2.5 gap-1.5 short:gap-1' : 'p-3 sm:p-5 gap-2 sm:gap-3 short:p-3 short:gap-1.5'
        } ${disabled ? 'cursor-default' : 'wh-parchment-card-interactive cursor-pointer'} ${
          fuseNote ? 'ring-2 ring-[#FDE047]' : ''
        } ${dimmed ? 'opacity-40' : ''} ${slamming ? 'card-slam' : ''}`}
      >
        <BrassCornerRivets inset="inset-1.5" />
        {bp.rare && (
          <span className="absolute -top-3 left-3 z-10">
            <WaxSealStamp label="Rare" tone="indigo" />
          </span>
        )}
        {(fuseNote || recommended) && (
          <span className="absolute -top-3 right-3 z-10">
            <WaxSealStamp label={fuseNote ? 'Fuses' : 'Recommended'} tone="gold" />
          </span>
        )}
        <span
          className={`flex items-center gap-2.5 ${
            compact ? '' : 'sm:flex-col sm:items-stretch short:flex-row short:items-center'
          }`}
        >
          <span
            className={`wh-chamber-bore rounded-lg shrink-0 flex items-center justify-center border-2 border-[#B88735]/80 ${
              compact
                ? 'w-11 h-11 short:w-9 short:h-9'
                : 'w-12 h-12 sm:w-full sm:h-28 short:w-11 short:h-11 order-first sm:order-last short:order-first'
            }`}
          >
            <ModuleIcon
              id={mod.archetypeId}
              className={compact ? 'w-7 h-7' : 'w-8 h-8 sm:w-16 sm:h-16 short:w-7 short:h-7'}
            />
          </span>
          <span className="flex flex-wrap items-baseline justify-between gap-1.5 min-w-0">
            <span
              className={`font-display font-bold text-[#221408] leading-tight ${
                compact ? 'text-[15px] short:text-[13px]' : 'text-base sm:text-xl short:text-base'
              }`}
            >
              {hotkey && (
                <span className="hidden pointer-fine:inline-block short:hidden wh-keycap mr-1.5 align-[0.1em]">
                  {hotkey}
                </span>
              )}
              {mod.name}
              {upgraded && !mod.upgraded ? ' +' : ''}
            </span>
            {reloadSec !== null && (
              <span className="inline-block rounded border border-[#9E6E24]/70 bg-[#E8C882]/75 px-1.5 py-0.5 text-[10.5px] font-mono-tabular font-bold text-[#3B2106] whitespace-nowrap">
                <GlossaryText text={`Reload ${reloadSec.toFixed(2)}s`} />
              </span>
            )}
          </span>
        </span>
        <span
          className={`text-[#2B180A] leading-snug font-medium ${
            compact ? 'text-xs' : 'text-[13px] sm:text-sm short:text-xs'
          }`}
        >
          <GlossaryText text={upgraded ? bp.upgradedSummary : mod.summary} />
        </span>
        {fuseNote && <span className="text-xs font-bold text-[#7A4A08]">{fuseNote}</span>}
        {missingElement && (
          <span className="text-xs font-bold text-[#9F1239]">
            You have no {missingElement[0].toUpperCase() + missingElement.slice(1)} yet
          </span>
        )}
        {footer && <span className="mt-auto pt-1">{footer}</span>}
      </button>
    </div>
  );
}

/** Plays the rare chime once when a crate with a rare module is on the table. */
export function useRareDealtSound(choices: readonly ModuleItem[]): void {
  const rareUid = choices.find((m) => MODULE_BLUEPRINTS[m.archetypeId].rare)?.uid;
  useEffect(() => {
    if (rareUid) soundEngine.playRareDealt();
  }, [rareUid]);
}

/** Plays a scene change: the old view is covered, then swept away. Remounts on `sceneKey`. */
export function SceneWipe({ sceneKey, tone }: { sceneKey: string; tone: 'iris' | 'cloud' }) {
  const [doneKey, setDoneKey] = useState(sceneKey);
  // A timer rather than `animationend`: the cover must go even if the animation never runs.
  useEffect(() => {
    const t = window.setTimeout(() => setDoneKey(sceneKey), 540);
    return () => window.clearTimeout(t);
  }, [sceneKey]);
  if (doneKey === sceneKey) return null;
  return (
    <div
      key={sceneKey}
      aria-hidden="true"
      className={`absolute inset-0 z-[35] pointer-events-none ${
        tone === 'iris' ? 'scene-iris' : 'scene-cloud'
      }`}
    />
  );
}
