import { useEffect, useRef } from 'react';
import { PILOT_SPEAKER } from '../game/pilotRadio';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { BiomeDispatch } from '../game/story/biomeDispatches';
import type { StarterPlaneId } from '../game/types';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { BrassCornerRivets } from './TactileChrome';

interface BiomeDispatchModalProps {
  act: 1 | 2 | 3;
  dispatch: BiomeDispatch;
  planeId: StarterPlaneId;
  onLaunch: () => void;
}

const ROMAN_ACT: Record<1 | 2 | 3, string> = { 1: 'Act I', 2: 'Act II', 3: 'Act III' };

/**
 * One-time parchment dispatch slip shown when entering a biome for the first time.
 * Dismissed via Launch button or Space/Enter. Respects the "Skip flight briefings" setting.
 */
export function BiomeDispatchModal({
  act,
  dispatch,
  planeId,
  onLaunch,
}: BiomeDispatchModalProps) {
  const launchRef = useRef<HTMLButtonElement>(null);
  const speakerId = PILOT_SPEAKER[planeId];
  const speaker = RADIO_SPEAKERS[speakerId];
  const reaction = dispatch.pilotReactions[planeId];

  useEffect(() => {
    launchRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onLaunch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLaunch]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Flight Dispatch: ${dispatch.biomeName}`}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0603]/84 p-4 select-none"
    >
      <div className="radio-chatter-enter wh-parchment-card relative w-full max-w-[560px] rounded-2xl p-5 sm:p-6 shadow-2xl shadow-black/80">
        <BrassCornerRivets inset="inset-2" />

        <p className="text-xs font-semibold text-[#6B461B] tracking-wide">
          <span>Flight Dispatch</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{ROMAN_ACT[act]}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{dispatch.bossName}</span>
        </p>

        <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#26160A] leading-tight [text-wrap:balance]">
          {dispatch.biomeName}
        </h2>

        <p className="mt-3 text-base sm:text-[17px] leading-relaxed text-[#382210]">
          {dispatch.worldNote}
        </p>

        <div className="mt-4 rounded-xl bg-[#22140B] border border-[#9B6E2A]/60 p-3.5 flex items-start gap-3.5">
          <SpeakerPortrait
            speakerId={speakerId}
            speaking
            sizeClass="w-16 h-16 sm:w-20 sm:h-20"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm sm:text-base font-bold leading-tight" style={{ color: speaker.nameHex }}>
              {speaker.name}
            </p>
            <p className="mt-1 text-sm sm:text-base leading-snug text-[#FAF2E2]">
              &ldquo;{reaction}&rdquo;
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs text-[#6B461B]">
            Shown once per sky · Toggle in Settings
          </p>
          <button
            ref={launchRef}
            type="button"
            onClick={onLaunch}
            className="wh-btn-brass min-h-[44px] px-7 rounded-lg text-base font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
          >
            Launch
          </button>
        </div>
      </div>
    </div>
  );
}
