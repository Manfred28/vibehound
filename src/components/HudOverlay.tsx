import { Pause, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';
import { BrassScripIcon } from './BrassScripIcon';
import { RadioChatterOverlay } from './RadioChatterOverlay';

interface HudOverlayProps {
  hud: HudSnapshot;
  runBrassScrip: number;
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
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4 select-none">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Flat Hull, Start Shield, Barrel-Roll Charges, Overcharge */}
        <div
          className={`w-[228px] sm:w-[252px] rounded-lg bg-[#0B111E]/84 backdrop-blur-[2px] border px-3 py-2 space-y-1.5 ${
            hpPct <= 30 ? 'border-rose-500/80' : 'border-[#D4A048]/35'
          }`}
        >
          {/* Encounter & Wave Line */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular leading-none">
            <span className="font-semibold text-[#FAF2E2] truncate">
              Act {hud.act} · {hud.encounterTitle}
            </span>
            <span className="text-[#CBD5E1] shrink-0">
              W{hud.wave}/{hud.totalWaves}
            </span>
          </div>

          {/* Start-of-Fight Shield Bar */}
          {hud.maxShield > 0 && (
            <div className="relative w-full h-3.5 rounded-xs bg-[#122033]/90 overflow-hidden">
              <div
                className="h-full bg-sky-400/90 transition-[width] duration-75"
                style={{ width: `${shieldPct}%` }}
              />
              <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[10px] font-mono-tabular font-semibold text-[#F8FAFC] drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                <span>SHIELD</span>
                <span>
                  {hud.shield}/{hud.maxShield}
                </span>
              </div>
            </div>
          )}

          {/* Flat Hull Bar */}
          <div className="relative w-full h-4 rounded-xs bg-[#261822]/90 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hpPct <= 25
                  ? 'bg-rose-500'
                  : hpPct <= 55
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-rose-600 to-amber-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
            <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[10px] font-mono-tabular font-bold text-[#FAF2E2] drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
              <span>HULL</span>
              <span>
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
          </div>

          {/* Barrel-Roll Charges + Scrip Footer */}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] font-mono-tabular">
            <div className="flex items-center gap-1.5">
              <Wind
                className={`w-3.5 h-3.5 ${
                  hud.isDashing
                    ? 'text-[#FDE047]'
                    : hud.dashCharges > 0
                      ? 'text-sky-300'
                      : 'text-[#64748B]'
                }`}
              />
              <div className="flex items-center gap-1">
                {Array.from({ length: hud.maxDashCharges }).map((_, i) => {
                  const ready = i < hud.dashCharges;
                  const recharging = i === hud.dashCharges;
                  return (
                    <div
                      key={i}
                      className="w-7 h-2 rounded-xs bg-[#1A2436] overflow-hidden border border-[#334155]"
                    >
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          ready ? 'bg-sky-300' : 'bg-sky-500/60'
                        }`}
                        style={{
                          width: ready
                            ? '100%'
                            : recharging
                              ? `${Math.round(hud.dashCooldownProgress * 100)}%`
                              : '0%',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-[#F5C563] font-semibold">
              <BrassScripIcon className="w-3 h-3" />
              <span>{runBrassScrip + hud.brassScripRun}</span>
            </span>
          </div>

          {/* Overcharge Cell Buff Indicator */}
          {hud.overchargeCellTimer > 0 && (
            <div className="flex items-center justify-between text-[10.5px] font-mono-tabular text-sky-200 pt-0.5 border-t border-[#1F2A3E]">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Zap className="w-3 h-3 text-sky-300" />
                <span>OVERCHARGE</span>
              </span>
              <span>{hud.overchargeCellTimer.toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* Top-Center: Boss Bar OR Sky Event Banner OR Wave Banner */}
        <div className="hidden sm:flex flex-1 flex-col items-center max-w-[460px] gap-1.5">
          {hud.boss && (
            <div className="w-full rounded-lg bg-[#140F17]/90 border border-[#D4A048]/60 px-3.5 py-2 space-y-1.5 shadow-lg shadow-black/50">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-display font-bold text-[#FAF2E2] truncate">
                  {hud.boss.name}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#F5C563] shrink-0">
                  Phase {hud.boss.phase} · {hud.boss.hp.toLocaleString()}/
                  {hud.boss.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-3 rounded-xs bg-[#2A1620] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-[width] duration-75"
                  style={{ width: `${bossPct}%` }}
                />
              </div>
            </div>
          )}

          {!hud.boss && hud.waveModifier && (
            <div className="w-full rounded-lg bg-[#0D1524]/90 border border-sky-400/50 px-3.5 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="font-display font-bold"
                  style={{ color: hud.waveModifier.accentHex ?? '#7DD3FC' }}
                >
                  {hud.waveModifier.name}
                </span>
                {hud.waveModifier.statusLabel && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#FAF2E2]">
                    {hud.waveModifier.statusLabel}
                  </span>
                )}
              </div>
              {hud.waveModifier.shortRule && (
                <div className="text-[11px] text-[#CBD5E1]">
                  {hud.waveModifier.shortRule}
                </div>
              )}
              {typeof hud.waveModifier.progress === 'number' && (
                <div className="w-full h-1.5 rounded-xs bg-[#1B273A] overflow-hidden">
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
            <div className="px-4 py-1.5 rounded-md bg-[#0C121F]/88 border border-[#D4A048]/45 text-xs font-display font-bold tracking-wide text-[#F5C563]">
              {hud.waveBannerText}
            </div>
          )}
        </div>

        {/* Top-Right: Mute & Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {!isTouchDevice && autoAimEnabled && (
            <div className="px-2.5 h-9 rounded-md bg-[#0E1420]/82 border border-[#D4A048]/45 flex items-center text-[11px] font-mono-tabular font-semibold text-[#F5C563]">
              Auto-Aim (Q)
            </div>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-md bg-[#0E1420]/82 border border-[#334155] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#FAF2E2] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause sortie"
            className="flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-md bg-[#0E1420]/82 border border-[#334155] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#FAF2E2] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM BAR: Touch Barrel-Roll Button + Radio Chatter + Quiet Control Hint */}
      <div className="flex items-end justify-between gap-3">
        <div className="hidden md:flex items-center gap-2 text-[11px] font-mono-tabular text-[#CBD5E1]/85 bg-[#0B111E]/72 border border-[#243043] rounded-md px-2.5 py-1">
          <span className="text-[#F5C563]">Space / Shift</span>
          <span>Barrel-Roll</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Q Auto-Aim</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Hostiles: {hud.enemiesRemaining}</span>
        </div>

        <div className="flex items-end gap-3 ml-auto">
          {activeChatter && (
            <RadioChatterOverlay
              chatter={activeChatter}
              isTouchDevice={isTouchDevice}
              onDismiss={onDismissChatter}
            />
          )}

          {isTouchDevice && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTriggerDash();
              }}
              aria-label="Barrel-Roll Dodge"
              className={`pointer-events-auto w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center font-mono-tabular text-[10px] font-bold shadow-lg ${
                hud.dashCharges > 0
                  ? 'bg-[#12273D]/90 border-sky-300 text-sky-100'
                  : 'bg-[#111722]/75 border-[#334155] text-[#64748B]'
              }`}
            >
              <Wind className="w-5 h-5" />
              <span>ROLL</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
