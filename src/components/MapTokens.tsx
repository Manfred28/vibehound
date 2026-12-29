/**
 * Living Sky Chart tokens. One rule for the player: if it moves, you can go there.
 * `sketch` is a still grey silhouette, `live` is in colour and flying, `cleared` is a stamp.
 */
import type { CSSProperties } from 'react';
import backRoomUrl from '../assets/images/arena_back_room_1798276609556.jpg';
import eternalLightUrl from '../assets/images/arena_eternal_light_cathedral_v2_1797244663388.jpg';
import finalMawUrl from '../assets/images/arena_final_maw_trench_v2_1797246820839.jpg';
import treasuryUrl from '../assets/images/arena_treasury_1798276609592.jpg';
import baronBargeUrl from '../assets/images/baron_cracked_barge_1796303223276.jpg';
import twilightUrl from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import cavernsUrl from '../assets/images/bg_act2_caverns_1797346953255.jpg';
import moltenUrl from '../assets/images/bg_act3_molten_1797346955668.jpg';
import sanctumUrl from '../assets/images/bg_act4_sanctum_1797346956065.jpg';
import endlessDarkUrl from '../assets/images/bg_dark_stratum1_outer_rim_1797348646070.jpg';
import arachneUrl from '../assets/images/boss_arachne_matriarch_1795944672739.jpg';
import ignisUrl from '../assets/images/boss_ignis_cat_v2_1796911944677.jpg';
import mawUrl from '../assets/images/boss_maw_leviathan_1796812372672.jpg';
import nyxUrl from '../assets/images/boss_nyx_void_1796389383236.jpg';
import purrditionUrl from '../assets/images/boss_purrdition_cat_v2_1796911948783.jpg';
import rookUrl from '../assets/images/boss_rook_lurcher_1798238382309.jpg';
import solariusUrl from '../assets/images/boss_solarius_light_1796898492026.jpg';
import vaultKingUrl from '../assets/images/boss_vault_king_1796478950483.jpg';
import zeppelinUrl from '../assets/images/cat_boss_baron_1795831768647.jpg';
import calicoUrl from '../assets/images/cat_calico_bomber_1795831763663.jpg';
import siameseUrl from '../assets/images/cat_siamese_sniper_1795831764816.jpg';
import tabbyUrl from '../assets/images/cat_tabby_scout_1795831762437.jpg';
import { getBossPlace, type BiomeActConfig } from '../game/biomes';
import type { BossKindId, RunNodeType, SkirmishIntelId } from '../game/types';
import { useChromaCutoutUrl } from '../hooks/useChromaCutout';

export type MapTokenState = 'sketch' | 'live' | 'cleared';

const ARENA_PREVIEW_BY_BIOME: Record<BiomeActConfig['id'], string> = {
  twilight_airspace: twilightUrl,
  cinder_caverns: cavernsUrl,
  the_back_room: backRoomUrl,
  molten_core: moltenUrl,
  ashen_sanctum: sanctumUrl,
  the_treasury: treasuryUrl,
  endless_dark: endlessDarkUrl,
  final_maw: finalMawUrl,
  eternal_light: eternalLightUrl,
};

export const BOSS_TOKEN_ART: Partial<Record<BossKindId, string>> = {
  boss_zeppelin: zeppelinUrl,
  boss_rook: rookUrl,
  boss_arachne: arachneUrl,
  boss_ignis: ignisUrl,
  boss_purrdition: purrditionUrl,
  boss_vault_king: vaultKingUrl,
  boss_nyx_void: nyxUrl,
  boss_maw_leviathan: mawUrl,
  boss_solarius_light: solariusUrl,
};

function Cutout({
  src,
  className = '',
  style,
}: {
  src: string;
  className?: string;
  style?: CSSProperties;
}) {
  const url = useChromaCutoutUrl(src);
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      className={`object-contain pointer-events-none ${className}`}
      style={style}
    />
  );
}

/** Three tabby scouts: flying a tight circle when live, parked in a V when sketched. */
function ScoutPatrol({ live }: { live: boolean }) {
  if (!live) {
    return (
      <>
        <Cutout src={tabbyUrl} className="absolute w-[46%] h-[46%] left-[27%] top-[42%]" />
        <Cutout src={tabbyUrl} className="absolute w-[40%] h-[40%] left-[2%] top-[10%]" />
        <Cutout src={tabbyUrl} className="absolute w-[40%] h-[40%] right-[2%] top-[10%]" />
      </>
    );
  }
  return (
    <>
      {[0, 120, 240].map((deg) => (
        <div key={deg} className="absolute inset-0" style={{ transform: `rotate(${deg}deg)` }}>
          <div className="map-orbit absolute inset-0">
            <Cutout
              src={tabbyUrl}
              className="absolute right-[-8%] top-[26%] w-[48%] h-[48%] map-lift"
            />
          </div>
        </div>
      ))}
    </>
  );
}

/** Heavy bomber flanked by two interceptors over a riveted crimson shield: all-Elite escort. */
function ArmoredEscort({ live }: { live: boolean }) {
  return (
    <div className={`absolute inset-[-4%] ${live ? 'map-bob' : ''}`}>
      {live && (
        <span className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.62),transparent_70%)]" />
      )}
      <svg
        viewBox="0 0 100 100"
        className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}
      >
        <path
          d="M50 7L87 19V47C87 72 70 87 50 94C30 87 13 72 13 47V19Z"
          fill="#5B1624"
          stroke="#E9C27A"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M50 13L81 23V47C81 68 67 81 50 87C33 81 19 68 19 47V23Z"
          fill="none"
          stroke="#2A0910"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="26" r="2.2" fill="#E9C27A" />
        <circle cx="77" cy="26" r="2.2" fill="#E9C27A" />
        <circle cx="50" cy="83" r="2.2" fill="#E9C27A" />
        <path
          d="M44 73H56M50 67V79"
          stroke="#FFD75E"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
      <Cutout
        src={siameseUrl}
        className={`absolute w-[40%] h-[40%] left-[4%] top-[14%] ${live ? 'map-lift' : ''}`}
      />
      <Cutout
        src={siameseUrl}
        className={`absolute w-[40%] h-[40%] right-[4%] top-[14%] ${live ? 'map-lift' : ''}`}
      />
      <Cutout
        src={calicoUrl}
        className={`absolute w-[56%] h-[56%] left-[22%] top-[22%] ${live ? 'map-lift' : ''}`}
      />
    </div>
  );
}

/** One big ace flying slow loops with a red smoke trail. */
function AceLoop({ live }: { live: boolean }) {
  if (!live) return <Cutout src={calicoUrl} className="absolute inset-[4%] w-[92%] h-[92%]" />;
  return (
    <>
      {[5, 4, 3, 2, 1].map((lag) => (
        <span
          key={lag}
          className="map-ace-loop absolute left-[41%] top-[41%] w-[18%] h-[18%] rounded-full bg-[#B4232F]"
          style={{
            animationDelay: `${lag * 0.11 - 4}s`,
            opacity: 0.6 - lag * 0.09,
            filter: 'blur(2px)',
          }}
        />
      ))}
      <div className="map-ace-loop absolute left-[14%] top-[14%] w-[72%] h-[72%]" style={{ animationDelay: '-4s' }}>
        <Cutout src={calicoUrl} className="w-full h-full map-lift" />
      </div>
    </>
  );
}

function BazaarBarge({ live }: { live: boolean }) {
  return (
    <div className={`absolute inset-[-8%] ${live ? 'map-bob' : ''}`}>
      {live && (
        <span className="bazaar-lantern-glow absolute inset-[14%] rounded-full bg-[radial-gradient(circle,rgba(255,196,84,0.85),transparent_68%)]" />
      )}
      <Cutout src={baronBargeUrl} className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`} />
      {live &&
        [
          [40, 42, 0],
          [58, 56, 0.9],
          [47, 62, 1.8],
        ].map(([left, top, delay]) => (
          <span
            key={left}
            className="bazaar-gold-twinkle absolute w-[9%] h-[9%] bg-[#FFF3B0]"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              animationDelay: `${delay}s`,
              clipPath: 'polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%)',
            }}
          />
        ))}
    </div>
  );
}

/** Grass airstrip seen from above: barn, runway, blinking lamps and a windsock. */
function FieldStrip({ live }: { live: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}>
      <ellipse cx="50" cy="56" rx="47" ry="34" fill="#6F8A4B" stroke="#33421F" strokeWidth="2.5" />
      <g transform="rotate(-18 54 62)">
        <rect x="14" y="54" width="78" height="17" rx="2" fill="#B79A6B" stroke="#4A3418" strokeWidth="2" />
        <path d="M20 62.5H86" stroke="#F6EBCB" strokeWidth="2" strokeDasharray="7 5" />
        {[18, 34, 50, 66, 82].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy="51.5" r="2.2" fill="#FFD75E" className={live ? 'map-lamp' : ''} style={{ animationDelay: `${i * 0.18}s` }} />
            <circle cx={x} cy="73.5" r="2.2" fill="#FFD75E" className={live ? 'map-lamp' : ''} style={{ animationDelay: `${i * 0.18}s` }} />
          </g>
        ))}
      </g>
      <path d="M12 46V28Q26 12 40 28V46Z" fill="#A23A2C" stroke="#3B150E" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M12 28Q26 12 40 28" fill="none" stroke="#E9C27A" strokeWidth="2.5" />
      <path d="M19 46V33H33V46Z" fill="#2A160C" stroke="#E9C27A" strokeWidth="1.5" />
      <path d="M72 44V12" stroke="#3B2A18" strokeWidth="3" strokeLinecap="round" />
      <g className={live ? 'map-windsock' : ''}>
        <path d="M72 12L98 17V22L72 25Z" fill="#E8632C" stroke="#4A1D0B" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M80 13.6V24.1M88 15.2V23.2" stroke="#FFF1DC" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** Turning storm front with a lightning flicker. */
function StormFront({ live }: { live: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}>
      <g className={live ? 'map-storm-turn' : ''}>
        <path
          d="M50 7C68 5 78 16 78 25C92 27 97 42 91 53C97 68 86 82 73 81C66 94 46 97 37 87C22 90 9 79 13 64C2 55 5 37 18 33C19 17 34 8 50 7Z"
          fill="#4C6684"
          stroke="#1C2B3D"
          strokeWidth="2.5"
        />
        <path
          d="M50 22C67 20 79 34 76 51C73 69 55 78 40 72C27 66 24 50 33 42C41 35 54 38 57 47C59 54 53 60 47 58"
          fill="none"
          stroke="#DCEBFA"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path d="M22 44C22 33 29 25 38 23M80 62C77 72 69 79 60 81" fill="none" stroke="#8FB0D0" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path
        d="M56 34L38 60H50L43 84L67 52H54L63 34Z"
        fill="#FFE36B"
        stroke="#5C3B06"
        strokeWidth="2"
        strokeLinejoin="round"
        className={live ? 'map-bolt' : ''}
      />
    </svg>
  );
}

function ClearedStamp() {
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-[8%] w-[84%] h-[84%] -rotate-12 opacity-80">
      <circle cx="50" cy="50" r="42" fill="none" stroke="#F1D9A4" strokeWidth="5" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#F1D9A4" strokeWidth="2" strokeDasharray="5 3" />
      <path d="M30 52L45 66L72 34" fill="none" stroke="#F1D9A4" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The beaten boss, singed and stamped, for the spoils screens. */
export function BossTrophy({ bossKind, className }: { bossKind: BossKindId; className: string }) {
  return (
    <div className={`relative ${className}`}>
      <Cutout
        src={BOSS_TOKEN_ART[bossKind] ?? zeppelinUrl}
        className="w-full h-full rotate-[14deg] brightness-[0.62] saturate-[0.7] drop-shadow-[0_8px_10px_rgba(0,0,0,0.7)]"
      />
      <span className="stamp-hit absolute left-1/2 top-[62%] -ml-[45%] w-[90%] text-center border-[3px] border-[#E5383F] rounded-sm font-display text-xs sm:text-xl short:text-[11px] font-bold text-[#FF5A5F] bg-[#1C0A08]/70">
        DOWNED
      </span>
    </div>
  );
}

export function MapToken({
  type,
  skirmishIntel,
  state,
  bossKind,
}: {
  type: RunNodeType;
  skirmishIntel?: SkirmishIntelId;
  state: MapTokenState;
  bossKind: BossKindId;
}) {
  if (state === 'cleared') return <ClearedStamp />;
  const live = state === 'live';
  const body = (() => {
    switch (type) {
      case 'skirmish':
        return skirmishIntel === 'armored_escort' ? (
          <ArmoredEscort live={live} />
        ) : (
          <ScoutPatrol live={live} />
        );
      case 'elite':
        return <AceLoop live={live} />;
      case 'bazaar':
        return <BazaarBarge live={live} />;
      case 'hangar':
        return <FieldStrip live={live} />;
      case 'sky_event':
        return <StormFront live={live} />;
      case 'boss': {
        const arenaUrl = ARENA_PREVIEW_BY_BIOME[getBossPlace(bossKind).id];
        return (
          <>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-[9%] rounded-full overflow-hidden border-2 shadow-[0_0_14px_rgba(0,0,0,0.85)] ${
                live
                  ? 'border-[#F5C563]/90 ring-2 ring-[#F5C563]/35'
                  : 'border-[#C6923A]/65 opacity-85'
              }`}
            >
              <img
                src={arenaUrl}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center scale-110 brightness-[0.82]"
              />
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(6,9,16,0.12)_35%,rgba(6,9,16,0.62)_100%)]" />
            </span>
            <Cutout
              src={BOSS_TOKEN_ART[bossKind] ?? zeppelinUrl}
              className={`relative z-10 absolute inset-0 w-full h-full map-lift ${live ? 'map-boss-awake' : 'map-boss-loom'}`}
            />
          </>
        );
      }
    }
  })();
  // The boss always looms in colour; everything else stays a grey silhouette until it can be reached.
  const inked = !live && type !== 'boss';
  return <div className={`absolute inset-0 ${inked ? 'map-ink' : ''}`}>{body}</div>;
}
