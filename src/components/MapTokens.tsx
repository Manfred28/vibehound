/**
 * Living Sky Chart tokens. One rule for the player: if it moves, you can go there.
 * `sketch` is a still grey silhouette, `live` is in colour and flying, `cleared` is a stamp.
 */
import { type CSSProperties, useId } from 'react';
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
import purrditionUrl from '../assets/images/boss_purrdition_clean_1798635071076.jpg';
import rookUrl from '../assets/images/boss_rook_lurcher_1798238382309.jpg';
import solariusUrl from '../assets/images/boss_solarius_light_1796898492026.jpg';
import vaultKingUrl from '../assets/images/boss_vault_king_1796478950483.jpg';
import cardBouncerUrl from '../assets/images/card_bouncer_1798634242903.jpg';
import cardDealerUrl from '../assets/images/card_dealer_1798634245342.jpg';
import cardPartnerUrl from '../assets/images/card_partner_1798634240899.jpg';
import zeppelinUrl from '../assets/images/cat_boss_baron_1795831768647.jpg';
import calicoUrl from '../assets/images/cat_calico_bomber_1795831763663.jpg';
import siameseUrl from '../assets/images/cat_siamese_sniper_1795831764816.jpg';
import tabbyUrl from '../assets/images/cat_tabby_scout_1795831762437.jpg';
import hellGargoyleUrl from '../assets/images/hell_gargoyle_cat_v2_1796911945589.jpg';
import hellImpUrl from '../assets/images/hell_imp_v2_1796156391470.jpg';
import hellWarlockUrl from '../assets/images/hell_warlock_v2_1796156395152.jpg';
import lightBastionUrl from '../assets/images/light_bastion_shorthair_1796898503541.jpg';
import lightOracleUrl from '../assets/images/light_oracle_birman_1796898495376.jpg';
import lightSeraphUrl from '../assets/images/light_seraph_ragdoll_1796898500722.jpg';
import magmaCaracalUrl from '../assets/images/magma_caracal_v2_1796154978964.jpg';
import magmaLynxUrl from '../assets/images/magma_lynx_v2_1796154977004.jpg';
import magmaTortieUrl from '../assets/images/magma_tortie_v2_1796154981075.jpg';
import spiderFangUrl from '../assets/images/spider_fang_cat_v2_1796985524102.jpg';
import spiderSkitterUrl from '../assets/images/spider_skitter_cat_v3_1796985549618.jpg';
import spiderWeaverUrl from '../assets/images/spider_weaver_cat_v3_1798637636934.jpg';
import vaultKoratUrl from '../assets/images/vault_korat_1798572370955.jpg';
import vaultMunchkinUrl from '../assets/images/vault_munchkin_1798572371392.jpg';
import vaultPersianUrl from '../assets/images/vault_persian_1798572394766.jpg';
import voidMaineCoonUrl from '../assets/images/void_maine_coon_1796389380444.jpg';
import voidEclipseUrl from '../assets/images/void_eclipse_1798709400000.jpg';
import voidSphynxUrl from '../assets/images/void_sphynx_1796389377922.jpg';
import voidTuxedoUrl from '../assets/images/void_tuxedo_1796389380559.jpg';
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

interface BiomeSquadArt {
  scout: string;
  heavy: string;
  flanker: string;
}

const DEFAULT_SQUAD_ART: BiomeSquadArt = {
  scout: tabbyUrl,
  heavy: calicoUrl,
  flanker: siameseUrl,
};

/** Act/biome-authentic enemy pack silhouettes for Sky Chart patrol, escort, and ace tokens. */
const BIOME_SQUAD_ART: Partial<Record<BossKindId, BiomeSquadArt>> = {
  boss_zeppelin: DEFAULT_SQUAD_ART,
  boss_rook: { scout: cardPartnerUrl, heavy: cardBouncerUrl, flanker: cardDealerUrl },
  boss_arachne: { scout: spiderSkitterUrl, heavy: spiderWeaverUrl, flanker: spiderFangUrl },
  boss_ignis: { scout: magmaLynxUrl, heavy: magmaTortieUrl, flanker: magmaCaracalUrl },
  boss_purrdition: { scout: hellImpUrl, heavy: hellGargoyleUrl, flanker: hellWarlockUrl },
  boss_vault_king: { scout: vaultMunchkinUrl, heavy: vaultPersianUrl, flanker: vaultKoratUrl },
  boss_solarius_light: { scout: lightSeraphUrl, heavy: lightBastionUrl, flanker: lightOracleUrl },
  boss_nyx_void: { scout: voidSphynxUrl, heavy: voidEclipseUrl, flanker: voidTuxedoUrl },
  boss_maw_leviathan: { scout: voidSphynxUrl, heavy: voidMaineCoonUrl, flanker: voidTuxedoUrl },
};

function getSquadArt(bossKind: BossKindId): BiomeSquadArt {
  return BIOME_SQUAD_ART[bossKind] ?? DEFAULT_SQUAD_ART;
}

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
      referrerPolicy="no-referrer"
      className={`object-contain pointer-events-none ${className}`}
      style={style}
    />
  );
}

/** Three local patrol scouts: flying a tight circle when live, parked in a V when sketched. */
function ScoutPatrol({ live, scoutUrl }: { live: boolean; scoutUrl: string }) {
  if (!live) {
    return (
      <>
        <Cutout src={scoutUrl} className="absolute w-[46%] h-[46%] left-[27%] top-[42%]" />
        <Cutout src={scoutUrl} className="absolute w-[40%] h-[40%] left-[2%] top-[10%]" />
        <Cutout src={scoutUrl} className="absolute w-[40%] h-[40%] right-[2%] top-[10%]" />
      </>
    );
  }
  return (
    <>
      {[0, 120, 240].map((deg) => (
        <div key={deg} className="absolute inset-0" style={{ transform: `rotate(${deg}deg)` }}>
          <div className="map-orbit absolute inset-0">
            <Cutout
              src={scoutUrl}
              className="absolute right-[-8%] top-[26%] w-[48%] h-[48%] map-lift"
            />
          </div>
        </div>
      ))}
    </>
  );
}

/** Heavy bomber flanked by two interceptors over a riveted crimson shield: all-Elite escort. */
function ArmoredEscort({ live, squad }: { live: boolean; squad: BiomeSquadArt }) {
  const uid = useId();
  return (
    <div className={`absolute inset-[-4%] ${live ? 'map-bob' : ''}`}>
      {live && (
        <span className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.62),transparent_70%)]" />
      )}
      <svg
        viewBox="0 0 100 100"
        className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}
      >
        <defs>
          <linearGradient id={`${uid}-shield`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8A1E34" />
            <stop offset="55%" stopColor="#581220" />
            <stop offset="100%" stopColor="#2E0810" />
          </linearGradient>
          <linearGradient id={`${uid}-trim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0B8" />
            <stop offset="50%" stopColor="#E4B055" />
            <stop offset="100%" stopColor="#8C5616" />
          </linearGradient>
        </defs>
        <path
          d="M50 7L87 19V47C87 72 70 87 50 94C30 87 13 72 13 47V19Z"
          fill={`url(#${uid}-shield)`}
          stroke={`url(#${uid}-trim)`}
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <path
          d="M50 13L81 23V47C81 68 67 81 50 87C33 81 19 68 19 47V23Z"
          fill="none"
          stroke="#2A0910"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="26" r="2.4" fill="#FDE68A" stroke="#2A0910" strokeWidth="1" />
        <circle cx="77" cy="26" r="2.4" fill="#FDE68A" stroke="#2A0910" strokeWidth="1" />
        <circle cx="50" cy="83" r="2.4" fill="#FDE68A" stroke="#2A0910" strokeWidth="1" />
        <path
          d="M44 73H56M50 67V79"
          stroke="#FFD75E"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
      <Cutout
        src={squad.flanker}
        className={`absolute w-[40%] h-[40%] left-[4%] top-[14%] ${live ? 'map-lift' : ''}`}
      />
      <Cutout
        src={squad.flanker}
        className={`absolute w-[40%] h-[40%] right-[4%] top-[14%] ${live ? 'map-lift' : ''}`}
      />
      <Cutout
        src={squad.heavy}
        className={`absolute w-[56%] h-[56%] left-[22%] top-[22%] ${live ? 'map-lift' : ''}`}
      />
    </div>
  );
}

/** One big ace flying slow loops with a red smoke trail. */
function AceLoop({ live, heavyUrl }: { live: boolean; heavyUrl: string }) {
  if (!live) return <Cutout src={heavyUrl} className="absolute inset-[4%] w-[92%] h-[92%]" />;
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
        <Cutout src={heavyUrl} className="w-full h-full map-lift" />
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

/** Grass airstrip seen from above: painted turf, runway, corrugated hangar roof, blinking lamps and a windsock. */
function FieldStrip({ live }: { live: boolean }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 100 100" className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}>
      <defs>
        <radialGradient id={`${uid}-turf`} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#89A85B" />
          <stop offset="68%" stopColor="#5F7A3E" />
          <stop offset="100%" stopColor="#3B4E24" />
        </radialGradient>
        <linearGradient id={`${uid}-runway`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D1B585" />
          <stop offset="100%" stopColor="#9A7C4E" />
        </linearGradient>
        <linearGradient id={`${uid}-roof`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D1513F" />
          <stop offset="55%" stopColor="#9C3224" />
          <stop offset="100%" stopColor="#651B12" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="56" rx="47" ry="34" fill={`url(#${uid}-turf)`} stroke="#283516" strokeWidth="2.8" />
      <ellipse cx="50" cy="56" rx="43" ry="30" fill="none" stroke="#B6D184" strokeOpacity="0.3" strokeWidth="1.2" />
      <g transform="rotate(-18 54 62)">
        <rect x="14" y="54" width="78" height="17" rx="2.5" fill={`url(#${uid}-runway)`} stroke="#3B2710" strokeWidth="2.2" />
        <path d="M20 62.5H86" stroke="#FAF0D2" strokeWidth="2.2" strokeDasharray="7 5" />
        {[18, 34, 50, 66, 82].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy="51.2" r="2.4" fill="#FFD75E" stroke="#3B2710" strokeWidth="0.9" className={live ? 'map-lamp' : ''} style={{ animationDelay: `${i * 0.18}s` }} />
            <circle cx={x} cy="73.8" r="2.4" fill="#FFD75E" stroke="#3B2710" strokeWidth="0.9" className={live ? 'map-lamp' : ''} style={{ animationDelay: `${i * 0.18}s` }} />
          </g>
        ))}
      </g>
      <path d="M12 46V28Q26 12 40 28V46Z" fill={`url(#${uid}-roof)`} stroke="#2B0E08" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M12 28Q26 12 40 28" fill="none" stroke="#F6D48A" strokeWidth="2.6" />
      <path d="M16 32H36M15 37H37" stroke="#4D150D" strokeOpacity="0.45" strokeWidth="1.1" />
      <path d="M19 46V33H33V46Z" fill="#211108" stroke="#E9C27A" strokeWidth="1.6" />
      <path d="M72 44V12" stroke="#2D1F10" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="72" cy="11.5" r="2" fill="#F5C45E" stroke="#2D1F10" strokeWidth="1" />
      <g className={live ? 'map-windsock' : ''}>
        <path d="M72 12L98 17V22L72 25Z" fill="#EB642B" stroke="#3B1506" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M80 13.6V24.1M88 15.2V23.2" stroke="#FFF4E0" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** Turning storm front with painted cumulus volume and a lightning flicker. */
function StormFront({ live }: { live: boolean }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 100 100" className={`absolute inset-0 w-full h-full ${live ? 'map-lift' : ''}`}>
      <defs>
        <radialGradient id={`${uid}-cloud`} cx="40%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#85A7CB" />
          <stop offset="52%" stopColor="#4A6788" />
          <stop offset="100%" stopColor="#22344B" />
        </radialGradient>
        <linearGradient id={`${uid}-bolt`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="50%" stopColor="#FFE05C" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <g className={live ? 'map-storm-turn' : ''}>
        <path
          d="M50 7C68 5 78 16 78 25C92 27 97 42 91 53C97 68 86 82 73 81C66 94 46 97 37 87C22 90 9 79 13 64C2 55 5 37 18 33C19 17 34 8 50 7Z"
          fill={`url(#${uid}-cloud)`}
          stroke="#132030"
          strokeWidth="2.8"
        />
        <path
          d="M50 22C67 20 79 34 76 51C73 69 55 78 40 72C27 66 24 50 33 42C41 35 54 38 57 47C59 54 53 60 47 58"
          fill="none"
          stroke="#E2F0FC"
          strokeOpacity="0.9"
          strokeWidth="5.6"
          strokeLinecap="round"
        />
        <path d="M22 44C22 33 29 25 38 23M80 62C77 72 69 79 60 81" fill="none" stroke="#9AC0E3" strokeWidth="3.8" strokeLinecap="round" />
      </g>
      <path
        d="M56 34L38 60H50L43 84L67 52H54L63 34Z"
        fill={`url(#${uid}-bolt)`}
        stroke="#3D2404"
        strokeWidth="2.3"
        strokeLinejoin="round"
        className={live ? 'map-bolt' : ''}
      />
    </svg>
  );
}

function ClearedStamp() {
  const uid = useId();
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-[8%] w-[84%] h-[84%] -rotate-12 opacity-85 drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]">
      <defs>
        <linearGradient id={`${uid}-stamp`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0C2" />
          <stop offset="100%" stopColor="#D7A757" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="43" fill="#23160A" fillOpacity="0.38" stroke={`url(#${uid}-stamp)`} strokeWidth="5" />
      <circle cx="50" cy="50" r="34.5" fill="none" stroke="#F1D9A4" strokeOpacity="0.82" strokeWidth="2" strokeDasharray="5 3" />
      <path d="M30 52L45 66L72 34" fill="none" stroke="#1E1207" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 52L45 66L72 34" fill="none" stroke={`url(#${uid}-stamp)`} strokeWidth="8.2" strokeLinecap="round" strokeLinejoin="round" />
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
  const squad = getSquadArt(bossKind);
  const body = (() => {
    switch (type) {
      case 'skirmish':
        return skirmishIntel === 'armored_escort' ? (
          <ArmoredEscort live={live} squad={squad} />
        ) : (
          <ScoutPatrol live={live} scoutUrl={squad.scout} />
        );
      case 'elite':
        return <AceLoop live={live} heavyUrl={squad.heavy} />;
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
