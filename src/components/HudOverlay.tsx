import { Flame, Pause, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';
import { BrassScripIcon } from './BrassScripIcon';
import { RadioChatterOverlay } from './RadioChatterOverlay';
import { PilotPortraitMedallion } from './TactileChrome';

interface HudOverlayProps {
  hud: HudSnapshot;
  runBrassScrip: number;
  barrelSlotCount: number;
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
  barrelSlotCount,
  muted,
  autoAimEnabled,
  isTouchDevice,
  activeChatter,
  onDismissChatter,
  onTogglePause,
  onToggleMute,
  onTriggerDash,
}: HudOverlayProps) {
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

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between wh-safe-hud select-none">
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
              className={`wh-hud-bezel relative z-10 pl-5 sm:pl-6 pr-2.5 sm:pr-3 py-1.5 sm:py-2 rounded-r-xl rounded-l-sm min-w-[144px] sm:min-w-[210px] space-y-1 sm:space-y-1.5 ${
                hpPct <= 30 ? 'ring-2 ring-rose-400/90' : ''
              }`}
            >
              {/* Crimson Enamel Hull Bar */}
              <div className="relative w-full h-4 sm:h-5 rounded-sm bg-[#21110E] border border-[#3E240B] overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]">
                <div
                  className="h-full wh-enamel-hull transition-[width] duration-75"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="absolute inset-0 px-1.5 sm:px-2 flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#FFF9EE] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  <span>HULL</span>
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

              {/* Encounter & Wave Stamp */}
              <div className="flex items-center justify-between gap-1.5 text-[9.5px] sm:text-[10px] font-mono-tabular font-bold text-[#FFF2D2] leading-none pt-0.5">
                <span className="truncate max-w-[100px] sm:max-w-[140px]">
                  Act {hud.act} · {hud.encounterTitle}
                </span>
                <span className="shrink-0 text-[#FCE09B]">
                  W{hud.wave}/{hud.totalWaves}
                </span>
              </div>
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
              <span className="text-[9.5px] sm:text-[10px] font-mono-tabular font-bold text-[#F5D388] pr-0.5 sm:pr-1">
                ROLL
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
            <div className="w-full relative flex items-center justify-center">
              {/* Left brass wing ornament (desktop/tablet) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 36 32"
                className="hidden md:block w-8 h-7 -mr-1.5 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)]"
              >
                <path d="M36 4 L4 4 L12 12 L0 16 L14 20 L8 28 L36 28 Z" fill="#A97928" stroke="#F4CE78" strokeWidth="1.5" />
              </svg>

              <div className="flex-1 min-w-0 wh-crimson-ribbon rounded-md px-2.5 sm:px-4 py-1 sm:py-1.5 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xs sm:text-base font-bold tracking-wide text-[#FFF7E2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] truncate">
                    {hud.boss.name}
                  </span>
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] font-bold text-[#FDE092] shrink-0">
                    P{hud.boss.phase} · {hud.boss.hp.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-2.5 sm:h-3 rounded-xs bg-[#260D12] border border-[#E5B558]/75 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.85)]">
                  <div
                    className="h-full bg-gradient-to-r from-[#DC2626] via-[#F97316] to-[#FACC15] transition-[width] duration-75"
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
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

          {!hud.boss && hud.waveModifier && (
            <div className="w-full wh-walnut-panel rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 space-y-0.5 sm:space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                <span
                  className="font-display font-bold truncate"
                  style={{ color: hud.waveModifier.accentHex ?? '#FDE092' }}
                >
                  {hud.waveModifier.name}
                </span>
                {hud.waveModifier.statusLabel && (
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] font-bold text-[#FFF6E0] shrink-0">
                    {hud.waveModifier.statusLabel}
                  </span>
                )}
              </div>
              {hud.waveModifier.shortRule && (
                <div className="hidden sm:block text-[11px] text-[#E6D4B8]">
                  {hud.waveModifier.shortRule}
                </div>
              )}
              {typeof hud.waveModifier.progress === 'number' && (
                <div className="w-full h-1.5 rounded-xs bg-[#170E07] overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-100"
                    style={{
                      width: `${Math.round(hud.waveModifier.progress * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {!hud.boss && hud.waveBannerText && (
            <div className="wh-crimson-ribbon px-3 sm:px-5 py-0.5 sm:py-1 rounded-sm text-[11px] sm:text-xs font-display font-bold tracking-wider text-[#FFF7E2] text-center truncate max-w-full">
              {hud.waveBannerText}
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

          <div className="wh-hud-bezel h-10 sm:h-11 px-2.5 sm:px-3 rounded-full flex items-center gap-1 sm:gap-1.5 text-xs font-mono-tabular font-extrabold text-[#FFF7E2]">
            <BrassScripIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{runBrassScrip + hud.brassScripRun}</span>
          </div>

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
        {/* Bottom-Left: Live Animated Rotary Brass Barrel Indicator & Quiet Flight Strip (desktop) */}
        <div className="hidden md:flex items-center gap-2.5">
          {(() => {
            const chambers = Math.max(4, Math.min(8, barrelSlotCount || 4));
            const activeIdx = hud.volleyCount % chambers;
            const rotationDeg = -(hud.volleyCount * (360 / chambers));
            const chamberRadius = chambers >= 8 ? 3.5 : chambers >= 6 ? 4.2 : 5.1;
            const ringRadius = chambers >= 8 ? 15.8 : 14.6;
            const blockCursor =
              hud.castBlockCount > 1
                ? (hud.castBlockCursor % hud.castBlockCount) + 1
                : 1;

            return (
              <>
                <div
                  title={`${chambers}-Chamber Evolving Barrel · Volley #${hud.volleyCount}`}
                  className="wh-hud-bezel w-14 h-14 rounded-full flex items-center justify-center relative"
                >
                  {/* Top brass firing-pin notch */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2 rounded-b-sm bg-gradient-to-b from-[#FFF3C4] to-[#C89132] border border-[#3C2208] z-10 shadow"
                  />
                  <svg
                    viewBox="0 0 56 56"
                    className="w-12 h-12 transition-transform duration-150 ease-out"
                    style={{ transform: `rotate(${rotationDeg}deg)` }}
                    aria-hidden="true"
                  >
                    <circle cx="28" cy="28" r="24" fill="#3A2611" stroke="#F0CA74" strokeWidth="2.5" />
                    <circle cx="28" cy="28" r="5" fill="#B58435" stroke="#241508" strokeWidth="1.5" />
                    {Array.from({ length: chambers }).map((_, i) => {
                      const ang = (i / chambers) * Math.PI * 2 - Math.PI / 2;
                      const cx = 28 + Math.cos(ang) * ringRadius;
                      const cy = 28 + Math.sin(ang) * ringRadius;
                      const isHot = i === activeIdx;
                      const isNext = i === (activeIdx + 1) % chambers;
                      return (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r={chamberRadius}
                          fill={
                            isHot
                              ? '#FDE047'
                              : isNext
                                ? '#7C5119'
                                : '#191008'
                          }
                          stroke={
                            isHot
                              ? '#FFFBEB'
                              : isNext
                                ? '#F4C96C'
                                : '#966B27'
                          }
                          strokeWidth="1.35"
                        />
                      );
                    })}
                  </svg>
                </div>

                <div className="px-3 py-1.5 rounded-lg bg-[#20140A]/82 border border-[#B88735]/65 text-[11px] font-mono-tabular text-[#EAD8B8] shadow-md flex items-center gap-2">
                  <span className="text-[#FCE09B] font-bold">
                    {chambers}-CH
                    {hud.castBlockCount > 1
                      ? ` · B${blockCursor}/${hud.castBlockCount}`
                      : ''}
                  </span>
                  <span aria-hidden="true" className="text-[#8A6732]">·</span>
                  <span className="text-[#F8CE6E] font-bold">Space / Shift</span>
                  <span>Roll</span>
                  <span aria-hidden="true" className="text-[#8A6732]">·</span>
                  <span>Hostiles: {hud.enemiesRemaining}</span>
                </div>
              </>
            );
          })()}
        </div>

        {/* Bottom-Right: Radio Chatter + Thumb-Sized Tactile Touch Roll Push-Button */}
        <div className="flex items-end gap-2.5 sm:gap-3 ml-auto max-w-full">
          {activeChatter && (
            <div className="max-w-[min(60vw,360px)] sm:max-w-[412px]">
              <RadioChatterOverlay
                chatter={activeChatter}
                isTouchDevice={isTouchDevice}
                onDismiss={onDismissChatter}
              />
            </div>
          )}

          {isTouchDevice && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTriggerDash();
              }}
              aria-label={`Barrel-Roll Dodge (${hud.dashCharges} charges ready)`}
              className={`pointer-events-auto relative shrink-0 w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center font-mono-tabular text-[10px] font-extrabold overflow-hidden touch-none ${
                hud.dashCharges > 0 ? 'wh-ignition-btn' : 'wh-lamp-dim text-[#9A7E56]'
              }`}
            >
              {/* Live Recharge Fill Sweep when all charges spent */}
              {hud.dashCharges === 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 right-0 bg-amber-400/35 transition-[height] duration-75"
                  style={{ height: `${Math.round(hud.dashCooldownProgress * 100)}%` }}
                />
              )}
              <Wind className="relative z-10 w-5 h-5" />
              <span className="relative z-10 leading-none mt-0.5">
                {hud.maxDashCharges > 1
                  ? `ROLL ×${hud.dashCharges}`
                  : 'ROLL'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
