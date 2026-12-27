import { Flame, Maximize2, Minimize2, Pause, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { twinBreechSplitAt } from '../game/chainCompiler';
import type { CastPlan, HudSnapshot, ModuleItem } from '../game/types';
import { useFullscreen } from '../hooks/useFullscreen';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';
import { BarrelCylinder } from './BarrelCylinder';
import { BrassScripIcon } from './BrassScripIcon';
import {
  getTopPlaqueKey,
  getTopPlaqueVisibility,
  nextTopPlaqueFadeState,
  type TopPlaqueFadeState,
} from './hudPlaqueFade';
import { BossConversation, RadioChatterOverlay } from './RadioChatterOverlay';
import { PilotPortraitMedallion } from './TactileChrome';

function TouchRollButton({
  dashCharges,
  maxDashCharges,
  dashCooldownProgress,
  onTriggerDash,
}: {
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownProgress: number;
  onTriggerDash: () => void;
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onTriggerDash();
      }}
      aria-label={`Barrel-Roll Dodge (${dashCharges} charges ready)`}
      className={`pointer-events-auto relative shrink-0 w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center font-mono-tabular text-[10px] font-extrabold overflow-hidden touch-none ${
        dashCharges > 0 ? 'wh-ignition-btn' : 'wh-lamp-dim text-[#9A7E56]'
      }`}
    >
      {/* Live Recharge Fill Sweep when all charges spent */}
      {dashCharges === 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 bg-amber-400/35 transition-[height] duration-75"
          style={{ height: `${Math.round(dashCooldownProgress * 100)}%` }}
        />
      )}
      <Wind className="relative z-10 w-5 h-5" />
      <span className="relative z-10 leading-none mt-0.5">
        {maxDashCharges > 1 ? `ROLL ×${dashCharges}` : 'ROLL'}
      </span>
    </button>
  );
}

interface HudOverlayProps {
  hud: HudSnapshot;
  /** Null in a flight log, where there is nothing to spend. */
  runBrassScrip: number | null;
  barrelSlots: (ModuleItem | null)[];
  castPlan: CastPlan | null;
  muted: boolean;
  autoAimEnabled: boolean;
  isTouchDevice: boolean;
  activeChatter: ActiveRadioDisplay | null;
  onDismissChatter: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onTriggerDash: () => void;
}

export function HudOverlay({
  hud,
  runBrassScrip,
  barrelSlots,
  castPlan,
  muted,
  autoAimEnabled,
  isTouchDevice,
  activeChatter,
  onDismissChatter,
  onTogglePause,
  onToggleMute,
  onTriggerDash,
}: HudOverlayProps) {
  const fullscreen = useFullscreen();
  const { saved } = useSettings();
  const dodgeButtonSide: 'left' | 'right' | null =
    saved.touchDodgeButton === 'left'
      ? 'left'
      : saved.touchDodgeButton === 'right' ||
          (saved.touchDodgeButton === 'auto' && isTouchDevice)
        ? 'right'
        : null;
  const hpPct =
    hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const shieldPct =
    hud.maxShield > 0
      ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100))
      : 0;
  const bossPct =
    hud.boss && hud.boss.maxHp > 0
      ? Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100))
      : 0;

  const activeModifier =
    hud.waveModifier && (!hud.boss || hud.waveModifier.staysWithBoss)
      ? hud.waveModifier
      : null;
  const plaqueKey = getTopPlaqueKey(activeModifier);
  const [plaqueFade, setPlaqueFade] = useState<TopPlaqueFadeState>(() =>
    nextTopPlaqueFadeState({ key: null, shownAtSec: 0 }, plaqueKey, hud.combatElapsedSec),
  );
  const resolvedPlaqueFade = nextTopPlaqueFadeState(
    plaqueFade,
    plaqueKey,
    hud.combatElapsedSec,
  );
  useEffect(() => {
    if (resolvedPlaqueFade !== plaqueFade) {
      setPlaqueFade(resolvedPlaqueFade);
    }
  }, [plaqueFade, resolvedPlaqueFade]);

  const plaqueVis = getTopPlaqueVisibility(
    activeModifier,
    resolvedPlaqueFade,
    hud.combatElapsedSec,
  );

  const activeBanner = !hud.boss ? hud.waveBannerText : null;
  const [renderedBanner, setRenderedBanner] = useState<string | null>(activeBanner);
  const bannerFadingOut = activeBanner === null && renderedBanner !== null;
  useEffect(() => {
    if (activeBanner !== null) {
      setRenderedBanner(activeBanner);
      return;
    }
    if (renderedBanner === null) return;
    const timer = window.setTimeout(() => setRenderedBanner(null), 500);
    return () => window.clearTimeout(timer);
  }, [activeBanner, renderedBanner]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between wh-safe-hud select-none">
      {hpPct > 0 && hpPct <= 30 && (
        <div aria-hidden="true" className="low-hull-vignette absolute inset-0 -z-10" />
      )}

      {activeChatter?.blocking && (
        <BossConversation
          chatter={activeChatter}
          isTouchDevice={isTouchDevice}
          onAdvance={onDismissChatter}
        />
      )}

      {/* TOP DIEGETIC COCKPIT ROW */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Barnaby Brass Medallion + Enamel Hull/Shield Gauges + Barrel-Roll Pilot Lamps */}
        <div className="relative flex flex-col gap-1 sm:gap-1.5 shrink-0">
          <div className="flex items-center">
            {/* Overlapping Brass Portrait Medallion matched to active pilot */}
            <div className="relative z-20 -mr-3.5 sm:-mr-4">
              <PilotPortraitMedallion
                planeId={hud.planeId}
                sizeClass="w-11 h-11 sm:w-15 sm:h-15"
              />
            </div>

            {/* Riveted Brass Gauge Housing */}
            <div
              className={`wh-hud-bezel relative z-10 pl-5 sm:pl-6 pr-2 sm:pr-3 py-1.5 sm:py-2 rounded-r-xl rounded-l-sm min-w-[126px] sm:min-w-[210px] space-y-1 sm:space-y-1.5 ${
                hpPct <= 30 ? 'ring-2 ring-rose-400/90' : ''
              }`}
            >
              {/* Crimson Enamel Hull Bar */}
              <div className="relative w-full h-4 sm:h-5 rounded-sm bg-[#21110E] border border-[#3E240B] overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]">
                <div
                  className="h-full wh-enamel-hull transition-[width] duration-75"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="absolute inset-0 px-1.5 sm:px-2 flex items-center justify-between text-[11px] sm:text-[13px] font-bold text-white [text-shadow:0_0_3px_#000,0_0_3px_#000,0_1px_2px_#000]">
                  <span>Hull</span>
                  <span>
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
              </div>

              {/* Sky-Blue Start Shield Enamel Tube */}
              {hud.maxShield > 0 && (
                <div className="relative w-full h-3 sm:h-3.5 rounded-sm bg-[#101C29] border border-[#3E240B] overflow-hidden shadow-[inset_0_2px_3px_rgba(0,0,0,0.85)]">
                  <div
                    className="h-full wh-enamel-shield transition-[width] duration-75"
                    style={{ width: `${shieldPct}%` }}
                  />
                  <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[9px] sm:text-[9.5px] font-mono-tabular font-bold text-[#F8FCFF] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    <span>SHIELD</span>
                    <span>
                      {hud.shield}/{hud.maxShield}
                    </span>
                  </div>
                </div>
              )}

              {hud.totalWaves > 1 && (
                <div className="text-[11px] sm:text-xs font-bold text-[#FFF2D2] leading-none pt-0.5">
                  Wave {hud.wave} of {hud.totalWaves}
                </div>
              )}
            </div>
          </div>

          {/* Barrel-Roll Glowing Amber Pilot Lamps + Overcharge Lamp */}
          <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2">
            <div className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full bg-[#24180D]/92 border-2 border-[#B88735] shadow-[0_3px_8px_rgba(0,0,0,0.65)]">
              {Array.from({ length: hud.maxDashCharges }).map((_, i) => {
                const ready = i < hud.dashCharges;
                const recharging = i === hud.dashCharges;
                return (
                  <div
                    key={i}
                    title="Barrel-Roll Boost Charge"
                    className={`relative w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center overflow-hidden ${
                      ready ? 'wh-lamp-ready' : 'wh-lamp-dim'
                    }`}
                  >
                    {recharging && (
                      <div
                        className="absolute bottom-0 left-0 right-0 bg-amber-400/55 transition-[height] duration-75"
                        style={{
                          height: `${Math.round(hud.dashCooldownProgress * 100)}%`,
                        }}
                      />
                    )}
                    <Flame
                      className={`relative z-10 w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                        ready
                          ? hud.isDashing
                            ? 'text-white scale-110'
                            : 'text-[#6B2D06]'
                          : 'text-[#8C7046]'
                      }`}
                    />
                  </div>
                );
              })}
              <span className="text-[11px] sm:text-xs font-bold text-[#F5D388] pr-0.5 sm:pr-1">
                {isTouchDevice ? 'Roll' : <kbd className="wh-keycap">Space</kbd>}
              </span>
            </div>

            {hud.overchargeCellTimer > 0 && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-full bg-[#0F2A40]/92 border-2 border-sky-300 text-[10px] sm:text-[10.5px] font-mono-tabular font-bold text-sky-100 shadow-[0_3px_10px_rgba(0,0,0,0.65)]">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-300" />
                <span>{hud.overchargeCellTimer.toFixed(1)}s</span>
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Always-Visible Ornate Boss Nameplate OR Sky Event Plaque */}
        <div className="flex flex-1 flex-col items-center min-w-0 max-w-[480px] gap-1">
          {hud.boss && (
            <div className="w-full relative flex items-center justify-center lg:tall:fixed lg:tall:bottom-4 lg:tall:left-1/2 lg:tall:-translate-x-1/2 lg:tall:w-[460px]">
              {/* Left brass wing ornament (desktop/tablet) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 36 32"
                className="hidden md:block w-8 h-7 -mr-1.5 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)]"
              >
                <path d="M36 4 L4 4 L12 12 L0 16 L14 20 L8 28 L36 28 Z" fill="#A97928" stroke="#F4CE78" strokeWidth="1.5" />
              </svg>

              <div
                className={`flex-1 min-w-0 rounded-md px-2.5 sm:px-4 py-1 sm:py-1.5 space-y-1 ${
                  hud.boss.isMiniboss ? 'wh-ace-ribbon' : 'wh-crimson-ribbon'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {hud.boss.isMiniboss && (
                        <span className="shrink-0 rounded-xs bg-amber-400/20 border border-amber-300/70 px-1 py-0.2 text-[9px] sm:text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-amber-200">
                          ACE
                        </span>
                      )}
                      <div className="font-display text-xs sm:text-base font-bold tracking-wide text-[#FFF7E2] leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] truncate">
                        {hud.boss.name}
                      </div>
                    </div>
                    {hud.boss.arenaName && (
                      <div className="font-display italic text-[10px] sm:text-xs tracking-wide text-[#F3D89A]/90 leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] truncate">
                        {hud.boss.arenaName}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end shrink-0 pt-0.5 leading-tight">
                    <span className="font-mono-tabular text-[10px] sm:text-[11px] font-bold text-[#FDE092]">
                      {hud.boss.staggered ? 'ARMOR BROKEN' : `Phase ${hud.boss.phase}`}
                    </span>
                    <span className="font-mono-tabular text-[9px] sm:text-[10px] font-semibold text-[#FFF2D2]/85">
                      {hud.boss.hp}/{hud.boss.maxHp}
                    </span>
                  </div>
                </div>
                <div className="relative w-full h-2.5 sm:h-3 rounded-xs bg-[#260D12] border border-[#E5B558]/75 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.boss.isMiniboss
                        ? hud.boss.phase >= 2
                          ? 'bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#FEF08A]'
                          : 'bg-gradient-to-r from-[#B45309] via-[#F59E0B] to-[#FDE047]'
                        : 'bg-gradient-to-r from-[#DC2626] via-[#F97316] to-[#FACC15]'
                    }`}
                    style={{ width: `${bossPct}%` }}
                  />
                  {hud.boss.isMiniboss && (
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-[1.5px] bg-[#FFFBEB]/70 shadow-[0_0_3px_#000]"
                      style={{ left: '55%' }}
                    />
                  )}
                </div>
                {hud.boss.maxArmor && hud.boss.maxArmor > 0 && (hud.boss.armor ?? 0) > 0 && (
                  <div className="w-full h-1.5 rounded-xs bg-[#0F172A] border border-slate-400/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#94A3B8] via-[#E2E8F0] to-[#F8FAFC] transition-[width] duration-75"
                      style={{
                        width: `${Math.max(0, Math.min(100, ((hud.boss.armor ?? 0) / hud.boss.maxArmor) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Right brass wing ornament (desktop/tablet) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 36 32"
                className="hidden md:block w-8 h-7 -ml-1.5 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)]"
              >
                <path d="M0 4 L32 4 L24 12 L36 16 L22 20 L28 28 L0 28 Z" fill="#A97928" stroke="#F4CE78" strokeWidth="1.5" />
              </svg>
            </div>
          )}

          {activeModifier && !plaqueVis.hidden && (
            <div
              className={`w-full wh-walnut-panel rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 space-y-0.5 sm:space-y-1 transition-opacity duration-700 ${
                plaqueVis.fadingOut ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                <span
                  className="font-display font-bold truncate"
                  style={{ color: activeModifier.accentHex ?? '#FDE092' }}
                >
                  {activeModifier.name}
                </span>
                {activeModifier.statusLabel && (
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] font-bold text-[#FFF6E0] shrink-0">
                    {activeModifier.statusLabel}
                  </span>
                )}
              </div>
              {activeModifier.shortRule && !plaqueVis.hideRule && (
                <div className="hidden sm:block text-[11px] text-[#E6D4B8]">
                  {activeModifier.shortRule}
                </div>
              )}
              {typeof activeModifier.progress === 'number' && (
                <div className="w-full h-1.5 rounded-xs bg-[#170E07] overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-100"
                    style={{
                      width: `${Math.round(activeModifier.progress * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {!hud.boss && renderedBanner && (
            <div
              className={`wh-crimson-ribbon px-3 sm:px-5 py-0.5 sm:py-1 rounded-sm text-[11px] sm:text-xs font-display font-bold tracking-wider text-[#FFF7E2] text-center truncate max-w-full transition-opacity duration-500 ${
                bannerFadingOut ? 'opacity-0' : 'opacity-100'
              }`}
            >
              {renderedBanner}
            </div>
          )}
        </div>

        {/* Top-Right: Stamped Brass Scrip Coin Pouch + Machined Brass Audio & Pause Knobs (>= 44px touch targets) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isTouchDevice && autoAimEnabled && (
            <div className="hidden lg:flex items-center h-9 px-2.5 rounded-md bg-[#24180D]/88 border border-[#C6923A]/75 text-[11px] font-mono-tabular font-bold text-[#F7CE70] shadow-md">
              Auto-Aim (Q)
            </div>
          )}

          {runBrassScrip !== null && (
            <div className="wh-hud-bezel h-10 sm:h-11 px-2 sm:px-3 rounded-full flex items-center gap-1 sm:gap-1.5 text-xs font-mono-tabular font-extrabold text-[#FFF7E2]">
              <BrassScripIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{runBrassScrip + hud.brassScripRun}</span>
            </div>
          )}

          {isTouchDevice && fullscreen.supported && (
            <button
              type="button"
              onClick={fullscreen.toggleFullscreen}
              aria-label={fullscreen.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center text-[#241304] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer touch-none"
            >
              {fullscreen.isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center text-[#241304] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer touch-none"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause sortie"
            className="wh-brass-dial w-11 h-11 rounded-full flex items-center justify-center text-[#241304] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer touch-none"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM DIEGETIC ROW: Compact Rotary Brass Barrel Cylinder + Radio Chatter + Touch Roll */}
      <div className="flex items-end justify-between gap-2 sm:gap-3">
        <div className="flex items-end gap-2.5">
          {dodgeButtonSide === 'left' && (
            <TouchRollButton
              dashCharges={hud.dashCharges}
              maxDashCharges={hud.maxDashCharges}
              dashCooldownProgress={hud.dashCooldownProgress}
              onTriggerDash={onTriggerDash}
            />
          )}
          <div className="hidden md:flex items-end gap-2.5">
            <BarrelCylinder
              slots={barrelSlots}
              loadedSlots={
                castPlan && castPlan.blocks.length > 0
                  ? castPlan.blocks[hud.castBlockCursor % castPlan.blocks.length].slotIndices
                  : []
              }
              splitAt={castPlan?.hasTwinBreechSplit ? twinBreechSplitAt(barrelSlots.length) : null}
              linkCharge={hud.linkCharge}
            />
            {!hud.boss && hud.enemiesRemaining > 0 && (
              <span className="mb-1 font-display text-lg font-bold text-[#FFE3A0] [text-shadow:0_0_4px_#000,0_1px_3px_#000]">
                {hud.enemiesRemaining} left
              </span>
            )}
          </div>
        </div>

        {/* Bottom-Right: Radio Chatter + Thumb-Sized Tactile Touch Roll Push-Button */}
        <div className="flex items-end gap-2.5 sm:gap-3 ml-auto max-w-full">
          {activeChatter && !activeChatter.blocking && (
            <div className="max-w-[min(60vw,360px)] sm:max-w-[412px]">
              <RadioChatterOverlay
                chatter={activeChatter}
                isTouchDevice={isTouchDevice}
                onDismiss={onDismissChatter}
              />
            </div>
          )}

          {dodgeButtonSide === 'right' && (
            <TouchRollButton
              dashCharges={hud.dashCharges}
              maxDashCharges={hud.maxDashCharges}
              dashCooldownProgress={hud.dashCooldownProgress}
              onTriggerDash={onTriggerDash}
            />
          )}
        </div>
      </div>
    </div>
  );
}
