import { useEffect, useRef, useState } from 'react';
import backRoomUrl from '../assets/images/arena_back_room_1798276609556.jpg';
import treasuryUrl from '../assets/images/arena_treasury_1798276609592.jpg';
import act1Url from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import act2Url from '../assets/images/bg_act2_caverns_1797346953255.jpg';
import act3Url from '../assets/images/bg_act3_molten_1797346955668.jpg';
import act4Url from '../assets/images/bg_act4_sanctum_1797346956065.jpg';
import mawUrl from '../assets/images/map_abyss_deep_angler_maw_1796732663965.jpg';
import spireUrl from '../assets/images/map_eternal_light_spire_1796898489753.jpg';
import voidUrl from '../assets/images/map_space_void_open_1796733337098.jpg';
import { soundEngine } from '../game/audio';
import { PILOT_SPEAKER } from '../game/pilotRadio';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { BiomeDispatch } from '../game/story/biomeDispatches';
import type { BossKindId, StarterPlaneId } from '../game/types';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { BrassCornerRivets } from './TactileChrome';

interface BiomeDispatchModalProps {
  act: 1 | 2 | 3;
  dispatch: BiomeDispatch;
  planeId: StarterPlaneId;
  onLaunch: () => void;
}

const ROMAN_ACT: Record<1 | 2 | 3, string> = { 1: 'Act I', 2: 'Act II', 3: 'Act III' };

const BIOME_POSTCARD_ART: Record<BossKindId, string> = {
  boss_zeppelin: act1Url,
  boss_arachne: act2Url,
  boss_rook: backRoomUrl,
  boss_ignis: act3Url,
  boss_purrdition: act4Url,
  boss_vault_king: treasuryUrl,
  boss_nyx_void: voidUrl,
  boss_maw_leviathan: mawUrl,
  boss_solarius_light: spireUrl,
};

/**
 * One-time vintage aviation postcard dispatch slip shown when entering a biome for the first time.
 * Dismissed via Launch button or Space/Enter. Respects the "Skip flight briefings" setting.
 */
export function BiomeDispatchModal({
  act,
  dispatch,
  planeId,
  onLaunch,
}: BiomeDispatchModalProps) {
  const launchRef = useRef<HTMLButtonElement>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const speakerId = PILOT_SPEAKER[planeId];
  const speaker = RADIO_SPEAKERS[speakerId];
  const reaction = dispatch.pilotReactions[planeId];
  const artUrl = BIOME_POSTCARD_ART[dispatch.bossKind];

  useEffect(() => {
    launchRef.current?.focus({ preventScroll: true });
    soundEngine.playPaperRustle();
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
      <div className="radio-chatter-enter wh-parchment-card relative w-full max-w-[580px] rounded-2xl p-4 sm:p-6 shadow-2xl shadow-black/80">
        <BrassCornerRivets inset="inset-2" />

        {/* Vintage 1930s aviation postcard header */}
        <div className="relative h-32 sm:h-40 w-full overflow-hidden rounded-xl border-2 border-[#7C531E] bg-[#1E130B] shadow-inner">
          {!imgFailed ? (
            <img
              src={artUrl}
              alt={`${dispatch.biomeName} aerial view`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-[linear-gradient(135deg,#3A2411_0%,#1A1008_100%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#140B05]/92 via-[#140B05]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
            <p className="text-xs font-semibold text-[#E8CFA0] tracking-wide">
              <span>Flight Dispatch</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{ROMAN_ACT[act]}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{dispatch.bossName}</span>
            </p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#FFF6E2] leading-tight [text-wrap:balance]">
              {dispatch.biomeName}
            </h2>
          </div>
        </div>

        <p className="mt-3.5 text-base sm:text-[17px] leading-relaxed text-[#382210]">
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

        <div className="mt-4 flex items-center justify-between gap-3">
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
