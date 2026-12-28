import { isBossKind, type BossKind } from './enemies/enemyMeta';
import type { EnemyKind } from './engineState';
import { PILOT_BOSS_MEETINGS } from './story/bossMeetings';

type CrestId = 'post' | 'underwriters' | 'treasury' | 'rook';

export type RadioSpeakerId =
  | 'barnaby'
  | 'sgt_bruiser'
  | 'pippa_spark'
  | 'dr_mottle'
  | 'baron_whiskers'
  | 'arachne'
  | 'ignis'
  | 'purrdition'
  | 'nyx_void'
  | 'charybdis'
  | 'solarius'
  | 'vault_king'
  | 'gilded_baron'
  | 'odile_fairweather'
  | 'aldous_thrimble'
  | 'vellum_pike'
  | 'rook_calloway'
  | 'buster_hound';

export type RadioPriority = 'story' | 'event' | 'drop';

export type PortraitMood =
  | 'neutral'
  | 'talking'
  | 'fierce'
  | 'proud'
  | 'alert'
  | 'smug';

export interface RadioSpeakerProfile {
  id: RadioSpeakerId;
  name: string;
  role: string;
  /** Painted 1930s gouache portrait. */
  portraitUrl?: string;
  /** SVG insignia crest rendered by `FactionCrest` when there is no painted portrait. */
  crestId?: CrestId;
  /** Optional alternate painted portrait frames keyed by reactive mood */
  expressionPortraits?: Partial<Record<PortraitMood, string>>;
  initials: string;
  /** Hairline frame border color hex */
  borderHex: string;
  /** Display name highlight color hex */
  nameHex: string;
  /** Subtle WebAudio radio chirp frequency profile */
  chirpPitchHz: number;
  chirpVoice: 'hero' | 'boss' | 'merchant';
}

export interface RadioLine {
  speaker: RadioSpeakerId;
  text: string;
  /** Optional override for reading time in seconds */
  durationSec?: number;
  /** Optional explicit portrait expression mood */
  mood?: PortraitMood;
}

export interface RadioTransmission {
  id: string;
  priority: RadioPriority;
  lines: RadioLine[];
  /** When true, plays immediately even while a HUD briefing banner is holding ambient chatter. */
  bypassHold?: boolean;
  /** When true, the fight is frozen behind this conversation and each line waits for the player. */
  blocking?: boolean;
  /** Distinguishes pre-fight blocking intros from post-fight blocking defeats. */
  blockingMode?: 'intro' | 'defeat';
  /** Custom label for the final confirmation button on blocking conversations (e.g. "Press On", "Fly Home"). */
  blockingCtaLabel?: string;
}

export const RADIO_SPEAKERS: Record<RadioSpeakerId, RadioSpeakerProfile> = {
  barnaby: {
    id: 'barnaby',
    name: 'Barnaby',
    role: 'Winghound Ace',
    portraitUrl: './src/assets/images/barnaby_pilot_portrait_v2_1797019761337.jpg',
    expressionPortraits: {
      proud: './src/assets/images/hangar_barnaby_proud_grin_1796911249065.jpg',
      fierce: './src/assets/images/hangar_barnaby_forge_goggles_1796911246364.jpg',
      alert: './src/assets/images/hangar_barnaby_forge_goggles_1796911246364.jpg',
    },
    initials: 'BW',
    borderHex: '#D4A048',
    nameHex: '#F5B041',
    chirpPitchHz: 620,
    chirpVoice: 'hero',
  },
  sgt_bruiser: {
    id: 'sgt_bruiser',
    name: 'Sgt. Bruiser',
    role: 'Flak Gunner',
    portraitUrl: './src/assets/images/portrait_sgt_bruiser_1798125437005.jpg',
    initials: 'SB',
    borderHex: '#EF4444',
    nameHex: '#FCA5A5',
    chirpPitchHz: 430,
    chirpVoice: 'hero',
  },
  pippa_spark: {
    id: 'pippa_spark',
    name: 'Pippa Spark',
    role: 'Lightning Racer',
    portraitUrl: './src/assets/images/portrait_pippa_spark_1798125437388.jpg',
    initials: 'PS',
    borderHex: '#38BDF8',
    nameHex: '#BAE6FD',
    chirpPitchHz: 780,
    chirpVoice: 'hero',
  },
  dr_mottle: {
    id: 'dr_mottle',
    name: 'Dr. Mottle',
    role: 'Flying Chemist',
    portraitUrl: './src/assets/images/portrait_dr_mottle_1798125439092.jpg',
    initials: 'DM',
    borderHex: '#4ADE80',
    nameHex: '#BBF7D0',
    chirpPitchHz: 540,
    chirpVoice: 'hero',
  },
  baron_whiskers: {
    id: 'baron_whiskers',
    name: 'Baron von Whiskers',
    role: 'Brass Dreadnought',
    portraitUrl: './src/assets/images/portrait_baron_whiskers_1796305430270.jpg',
    initials: 'VW',
    borderHex: '#F43F5E',
    nameHex: '#FDA4AF',
    chirpPitchHz: 390,
    chirpVoice: 'boss',
  },
  arachne: {
    id: 'arachne',
    name: 'Lady Arachne',
    role: 'Silk-Rigged Weaver',
    portraitUrl: './src/assets/images/portrait_arachne_silk_1796305431548.jpg',
    initials: 'LA',
    borderHex: '#C084FC',
    nameHex: '#E9D5FF',
    chirpPitchHz: 470,
    chirpVoice: 'boss',
  },
  ignis: {
    id: 'ignis',
    name: 'Ignis von Vulcan',
    role: 'Foundry Master',
    portraitUrl: './src/assets/images/portrait_ignis_vulcan_1796305432930.jpg',
    initials: 'IV',
    borderHex: '#FB923C',
    nameHex: '#FDBA74',
    chirpPitchHz: 310,
    chirpVoice: 'boss',
  },
  purrdition: {
    id: 'purrdition',
    name: 'Lord Purrdition',
    role: 'The Crimson Sovereign',
    portraitUrl: './src/assets/images/portrait_lord_purrdition_1796305435222.jpg',
    initials: 'LP',
    borderHex: '#EF4444',
    nameHex: '#FCA5A5',
    chirpPitchHz: 350,
    chirpVoice: 'boss',
  },
  nyx_void: {
    id: 'nyx_void',
    name: 'Arch-Baroness Nyx',
    role: 'Eclipse Cartographer',
    portraitUrl: './src/assets/images/portrait_nyx_void_1796389383079.jpg',
    expressionPortraits: {
      fierce: './src/assets/images/portrait_nyx_intense_1798450135909.jpg',
      alert: './src/assets/images/portrait_nyx_intense_1798450135909.jpg',
    },
    initials: 'AN',
    borderHex: '#C084FC',
    nameHex: '#E9D5FF',
    chirpPitchHz: 430,
    chirpVoice: 'boss',
  },
  charybdis: {
    id: 'charybdis',
    name: 'Charybdis, the Maw',
    role: 'Trench Leviathan',
    portraitUrl: './src/assets/images/portrait_charybdis_maw_1796833547109.jpg',
    initials: 'CM',
    borderHex: '#2DD4BF',
    nameHex: '#5EEAD4',
    chirpPitchHz: 260,
    chirpVoice: 'boss',
  },
  solarius: {
    id: 'solarius',
    name: 'Arch-Seraph Solarius',
    role: 'Cantor of the Eternal Light',
    portraitUrl: './src/assets/images/portrait_solarius_light_1797043596528.jpg',
    initials: 'AS',
    borderHex: '#F5B041',
    nameHex: '#FEF08A',
    chirpPitchHz: 520,
    chirpVoice: 'boss',
  },
  vault_king: {
    id: 'vault_king',
    name: 'The Vault King',
    role: 'Grand Sovereign Bullion',
    portraitUrl: './src/assets/images/portrait_vault_king_1796478953312.jpg',
    initials: 'VK',
    borderHex: '#FBBF24',
    nameHex: '#FDE047',
    chirpPitchHz: 340,
    chirpVoice: 'boss',
  },
  gilded_baron: {
    id: 'gilded_baron',
    name: 'The Gilded Baron',
    role: 'Sky-Smuggler Bazaar',
    portraitUrl: './src/assets/images/portrait_gilded_baron_1796305436329.jpg',
    initials: 'GB',
    borderHex: '#F5B041',
    nameHex: '#FDE047',
    chirpPitchHz: 760,
    chirpVoice: 'merchant',
  },
  odile_fairweather: {
    id: 'odile_fairweather',
    name: 'Odile Fairweather',
    role: 'Postmistress, Winghound Post',
    portraitUrl: './src/assets/images/portrait_odile_fairweather_1798241412120.jpg',
    crestId: 'post',
    initials: 'OF',
    borderHex: '#E8735A',
    nameHex: '#FDBA9F',
    chirpPitchHz: 690,
    chirpVoice: 'hero',
  },
  aldous_thrimble: {
    id: 'aldous_thrimble',
    name: 'Aldous Thrimble',
    role: 'Actuary, Cloudline Underwriters',
    portraitUrl: './src/assets/images/portrait_aldous_thrimble_1798238378103.jpg',
    crestId: 'underwriters',
    initials: 'AT',
    borderHex: '#7DD3FC',
    nameHex: '#BAE6FD',
    chirpPitchHz: 560,
    chirpVoice: 'merchant',
  },
  vellum_pike: {
    id: 'vellum_pike',
    name: 'Vellum Pike',
    role: 'Undersecretary, Sky-Treasury',
    portraitUrl: './src/assets/images/portrait_vellum_pike_1798238376198.jpg',
    crestId: 'treasury',
    initials: 'VP',
    borderHex: '#C4B5FD',
    nameHex: '#DDD6FE',
    chirpPitchHz: 410,
    chirpVoice: 'boss',
  },
  rook_calloway: {
    id: 'rook_calloway',
    name: 'Rook Calloway',
    role: 'The Sable Lurcher',
    portraitUrl: './src/assets/images/portrait_rook_calloway_1798238379579.jpg',
    crestId: 'rook',
    initials: 'RC',
    borderHex: '#A3E635',
    nameHex: '#D9F99D',
    chirpPitchHz: 540,
    chirpVoice: 'merchant',
  },
  buster_hound: {
    id: 'buster_hound',
    name: 'Buster Hound',
    role: 'Sky-Cartographer',
    portraitUrl: './src/assets/images/portrait_buster_hound_1798241413733.jpg',
    initials: 'BH',
    borderHex: '#C9A26B',
    nameHex: '#EAD2A8',
    chirpPitchHz: 480,
    chirpVoice: 'hero',
  },
};

export function resolveSpeakerPortraitUrl(
  speakerId: RadioSpeakerId,
  mood: PortraitMood = 'neutral'
): string | undefined {
  const speaker = RADIO_SPEAKERS[speakerId];
  return speaker.expressionPortraits?.[mood] ?? speaker.portraitUrl;
}

export function resolveRadioPortraitMood(
  transmissionId: string,
  priority: RadioPriority,
  line: RadioLine
): PortraitMood {
  if (line.mood) return line.mood;

  const speaker = RADIO_SPEAKERS[line.speaker];
  const idLower = transmissionId.toLowerCase();
  const textLower = line.text.toLowerCase();

  if (speaker.chirpVoice === 'merchant') {
    return /broke|short|tab|scrip|empty/.test(textLower) ? 'alert' : 'smug';
  }

  if (priority === 'drop') {
    return 'proud';
  }

  if (/defeat|victory|clear|complete|win|extract|crown/.test(idLower)) {
    return speaker.chirpVoice === 'boss' ? 'fierce' : 'proud';
  }

  if (/phase|enrage|half_hp|low_hp|warning|alert|intercept|ambush/.test(idLower)) {
    return speaker.chirpVoice === 'boss' ? 'fierce' : 'alert';
  }

  if (speaker.chirpVoice === 'boss') {
    if (/boss_|intro|taunt|spawn/.test(idLower)) {
      return /fire|burn|pin|kneel|sink|shatter|liquidate|sentence|melt/.test(textLower)
        ? 'fierce'
        : 'smug';
    }
    return 'fierce';
  }

  if (/watch|brace|hull|tight|goggles|trench|horizon|flagship/.test(textLower)) {
    return 'alert';
  }

  if (/sweet|clean haul|prime brass|payday|bells|framed|settled/.test(textLower)) {
    return 'proud';
  }

  return 'talking';
}

/** Alias kept for existing call sites; the source of truth is `enemies/enemyMeta.ts`. */
export type ActBossKind = BossKind;

const BOSS_KIND_TO_SPEAKER: Record<ActBossKind, RadioSpeakerId> = {
  boss_zeppelin: 'baron_whiskers',
  boss_arachne: 'arachne',
  boss_ignis: 'ignis',
  boss_purrdition: 'purrdition',
  boss_nyx_void: 'nyx_void',
  boss_maw_leviathan: 'charybdis',
  boss_solarius_light: 'solarius',
  boss_vault_king: 'vault_king',
  boss_rook: 'rook_calloway',
};

export function isActBossKind(kind: EnemyKind): kind is ActBossKind {
  return isBossKind(kind);
}

/** Crisp reading duration scaled by length (~3.8s to ~6.2s per line). */
export function computeRadioLineDurationSec(line: RadioLine): number {
  if (typeof line.durationSec === 'number' && line.durationSec > 0) {
    return line.durationSec;
  }
  return Math.max(3.8, Math.min(6.2, 2.7 + line.text.length * 0.036));
}

function pickRandom<T>(items: ReadonlyArray<T>, exclude?: T): T {
  if (items.length <= 1) return items[0];
  const pool = exclude !== undefined ? items.filter((i) => i !== exclude) : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}

// ==================== ACT BOSS CHATTER ====================

interface BossChatterScript {
  introStoryId: string;
  defeatStoryId: string;
  repeatIntros: RadioLine[];
  phase2: RadioLine[];
  phase3: RadioLine[];
  repeatDefeats: RadioLine[];
}

const BOSS_SCRIPTS: Record<ActBossKind, BossChatterScript> = {
  boss_zeppelin: {
    introStoryId: 'boss_baron_intro',
    defeatStoryId: 'boss_baron_defeat',
    repeatIntros: [
      {
        speaker: 'baron_whiskers',
        text: 'Back without a permit, terrier? Sound the brass horns.',
      },
      {
        speaker: 'baron_whiskers',
        text: 'Same tattered biplane, same unpaid tariff. Man the broadsides.',
      },
    ],
    phase2: [
      {
        speaker: 'baron_whiskers',
        text: 'Full steam to the turbines. Bring the forward batteries to bear.',
      },
    ],
    phase3: [
      {
        speaker: 'baron_whiskers',
        text: 'You dented the brass crest. Fire everything on the deck!',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Dirigible's down. Good brass on that hull, at least.",
      },
      {
        speaker: 'baron_whiskers',
        text: 'Not the starboard trim again. Do you know what copper leaf costs?',
      },
    ],
  },
  boss_arachne: {
    introStoryId: 'boss_arachne_intro',
    defeatStoryId: 'boss_arachne_defeat',
    repeatIntros: [
      {
        speaker: 'arachne',
        text: 'Back in my parlor so soon, little pilot. You never did learn to knock.',
      },
      {
        speaker: 'arachne',
        text: 'Your propeller shreds my curtains every visit. Come closer.',
      },
    ],
    phase2: [
      {
        speaker: 'arachne',
        text: 'Clumsy wing-work. Tighten the upper looms.',
      },
    ],
    phase3: [
      {
        speaker: 'arachne',
        text: 'Enough courtesy. Pin him to the stone.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Clear of the looms. Best move before she patches the ceiling.',
      },
      {
        speaker: 'arachne',
        text: 'Terrier fur in my crystal work. Dreadful guest.',
      },
    ],
  },
  boss_ignis: {
    introStoryId: 'boss_ignis_intro',
    defeatStoryId: 'boss_ignis_defeat',
    repeatIntros: [
      {
        speaker: 'ignis',
        text: "Back to test the rivets, terrier? Let's see how your hull holds temper.",
      },
      {
        speaker: 'ignis',
        text: "Stoke the lower flue. The little dog's back for scrap.",
      },
    ],
    phase2: [
      {
        speaker: 'ignis',
        text: 'Tough little frame. Open the draft dampers.',
      },
    ],
    phase3: [
      {
        speaker: 'ignis',
        text: "Good steel bends before it breaks. Let's find your melting point.",
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Bellows are quiet. Best brass in the mantle.',
      },
      {
        speaker: 'ignis',
        text: 'Take your salvage and clear my chimney.',
      },
    ],
  },
  boss_purrdition: {
    introStoryId: 'boss_purrdition_intro',
    defeatStoryId: 'boss_purrdition_defeat',
    repeatIntros: [
      {
        speaker: 'purrdition',
        text: 'An unannounced encore. Dim the braziers and strike the organ.',
      },
      {
        speaker: 'purrdition',
        text: 'The soot-stained hound returns to scuff my marble.',
      },
    ],
    phase2: [
      {
        speaker: 'purrdition',
        text: 'You chipped the sovereign filigree. Unforgivable.',
      },
    ],
    phase3: [
      {
        speaker: 'purrdition',
        text: 'My velvet! My lighting! Kneel before the Sanctum, ruffian!',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Curtain call. Compass still pulls straight down.',
      },
      {
        speaker: 'purrdition',
        text: 'Take the spoils and stay off the candelabras.',
      },
    ],
  },
  boss_nyx_void: {
    introStoryId: 'boss_nyx_void_intro',
    defeatStoryId: 'boss_nyx_void_defeat',
    repeatIntros: [
      {
        speaker: 'nyx_void',
        text: 'Back for another bearing check, Barnaby? My astrolabe is calibrated.',
      },
      {
        speaker: 'barnaby',
        text: 'Just passing through your meridian, Nyx. Try not to scratch the cowl.',
      },
    ],
    phase2: [
      {
        speaker: 'nyx_void',
        text: 'Still flying like a county barnstormer. Align the outer rings.',
      },
    ],
    phase3: [
      {
        speaker: 'nyx_void',
        text: 'Total Eclipse. Hold your line if you can, Barnaby.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'nyx_void',
        text: 'Clean flying. Ten fathoms deeper next time.',
      },
      {
        speaker: 'barnaby',
        text: "Astrolabe's down. Still can't believe she kept a grudge for four years.",
      },
    ],
  },
  boss_maw_leviathan: {
    introStoryId: 'boss_charybdis_intro',
    defeatStoryId: 'boss_charybdis_defeat',
    repeatIntros: [
      {
        speaker: 'charybdis',
        text: 'The little wing returns to the deep current.',
      },
      {
        speaker: 'barnaby',
        text: 'Easy, old girl. Just passing through the lantern light.',
      },
    ],
    phase2: [
      {
        speaker: 'charybdis',
        text: 'The lantern wakes. The water closes.',
      },
    ],
    phase3: [
      {
        speaker: 'charybdis',
        text: 'Twin lamps. Deep jaw. Sink.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'Easy, old girl. Just passing through the lantern light.',
      },
      {
        speaker: 'charybdis',
        text: 'The current spares you. The deeper trench waits.',
      },
    ],
  },
  boss_solarius_light: {
    introStoryId: 'boss_solarius_light_intro',
    defeatStoryId: 'boss_solarius_light_defeat',
    repeatIntros: [
      {
        speaker: 'solarius',
        text: 'The choir bells announce your climb, little hound. Let us measure your trim against the Zenith.',
      },
      {
        speaker: 'barnaby',
        text: 'Fresh oil in the engine, Solarius. Ready for another choir rehearsal.',
      },
    ],
    phase2: [
      {
        speaker: 'solarius',
        text: 'Set the prisms. Let no shadow linger in the nave.',
      },
    ],
    phase3: [
      {
        speaker: 'solarius',
        text: 'Full zenith. Show the Spire how a mail hound flies.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'The Spire rang clear today, Solarius. Hold the chord until I am back.',
      },
      {
        speaker: 'barnaby',
        text: 'You sing loud for a fellow keeping watch over a storm.',
      },
    ],
  },
  boss_vault_king: {
    introStoryId: 'boss_vault_king_intro',
    defeatStoryId: 'boss_vault_king_defeat',
    repeatIntros: [
      {
        speaker: 'vault_king',
        text: 'Your airspace arrears have compounded, hound. Time to liquidate.',
      },
      {
        speaker: 'barnaby',
        text: "Never met a strongbox that couldn't use a little ventilation.",
      },
    ],
    phase2: [
      {
        speaker: 'vault_king',
        text: 'Seal the vault doors. Bring the Treasury Dial to bear.',
      },
    ],
    phase3: [
      {
        speaker: 'vault_king',
        text: 'Full reserve release. Bury him in bullion.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'vault_king',
        text: 'Audit adjourned. Stay out of the bullion lanes.',
      },
      {
        speaker: 'barnaby',
        text: "Vault door's sprung. Clean payday.",
      },
    ],
  },
  boss_rook: {
    introStoryId: 'boss_rook_intro',
    defeatStoryId: 'boss_rook_defeat',
    repeatIntros: [
      {
        speaker: 'rook_calloway',
        text: 'Deal me in, Barnaby. House rules, no refunds.',
      },
    ],
    phase2: [
      {
        speaker: 'rook_calloway',
        text: "Raising the stakes. Let's see you read this hand.",
      },
    ],
    phase3: [
      {
        speaker: 'rook_calloway',
        text: 'Last ante. Everything I have goes on the table.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'rook_calloway',
        text: 'Fold. Same as last time.',
      },
    ],
  },
};

export function getBossIntroStoryId(bossKind: ActBossKind): string {
  return BOSS_SCRIPTS[bossKind].introStoryId;
}

export function hasSeenBossFirstIntro(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>
): boolean {
  return seenChatterIds.includes(BOSS_SCRIPTS[bossKind].introStoryId);
}

export function getBossStoryIds(bossKind: ActBossKind): {
  introStoryId: string;
  defeatStoryId: string;
} {
  const script = BOSS_SCRIPTS[bossKind];
  return {
    introStoryId: script.introStoryId,
    defeatStoryId: script.defeatStoryId,
  };
}

export function getBossIntroChatter(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } {
  const script = BOSS_SCRIPTS[bossKind];
  const isFirst = !seenChatterIds.includes(script.introStoryId);
  if (isFirst) {
    return {
      transmission: {
        id: `${script.introStoryId}_first`,
        priority: 'story',
        lines: [...PILOT_BOSS_MEETINGS[bossKind].terrier.intro],
      },
      markSeenId: script.introStoryId,
    };
  }
  return {
    transmission: {
      id: `${script.introStoryId}_repeat_${Date.now()}`,
      priority: 'event',
      lines: [pickRandom(script.repeatIntros)],
    },
  };
}

export function getBossPhaseChatter(
  bossKind: ActBossKind,
  phase: 2 | 3
): RadioTransmission {
  const script = BOSS_SCRIPTS[bossKind];
  const pool = phase === 2 ? script.phase2 : script.phase3;
  return {
    id: `${bossKind}_phase_${phase}_${Date.now()}`,
    priority: 'event',
    lines: [pickRandom(pool)],
  };
}

export function getBossDefeatChatter(
  bossKind: ActBossKind,
  seenChatterIds: ReadonlyArray<string>
): { transmission: RadioTransmission; markSeenId?: string } {
  const script = BOSS_SCRIPTS[bossKind];
  const isFirst = !seenChatterIds.includes(script.defeatStoryId);
  if (isFirst) {
    return {
      transmission: {
        id: `${script.defeatStoryId}_first`,
        priority: 'story',
        lines: [...PILOT_BOSS_MEETINGS[bossKind].terrier.defeat],
      },
      markSeenId: script.defeatStoryId,
    };
  }
  return {
    transmission: {
      id: `${script.defeatStoryId}_repeat_${Date.now()}`,
      priority: 'story',
      lines: [pickRandom(script.repeatDefeats)],
    },
  };
}

export function getBossSpeakerId(bossKind: ActBossKind): RadioSpeakerId {
  return BOSS_KIND_TO_SPEAKER[bossKind];
}

const BOSS_SPECIAL_ATTACK_LINES: Partial<
  Record<ActBossKind, Record<string, { first: string }>>
> = {
  boss_zeppelin: {
    imperial_yarn_ball: {
      first: 'Clear the deck. Release the Imperial Sphere.',
    },
  },
  boss_arachne: {
    silk_loom_trap: {
      first: 'Hold still. Let me take your measure.',
    },
    brood_hatch: {
      first: 'Wake up, little ones. Clip his rudder.',
    },
  },
  boss_ignis: {
    crucible_slam: {
      first: 'Clear the gantry. Crucible drop!',
    },
    tectonic_caldera: {
      first: "Floor's splitting. Keep your wings high.",
    },
  },
  boss_purrdition: {
    crimson_lightning: {
      first: 'Strike the choir-coils. Burn him from the nave.',
    },
    bone_cage_smash: {
      first: 'Nowhere to bank. Sovereign sentence!',
    },
  },
  boss_nyx_void: {
    void_wells: {
      first: 'Pulling you off bearing.',
    },
    astrolabe_beams: {
      first: 'Meridians locked. Sweep the deck.',
    },
    rift_step: {
      first: 'Behind your rudder, Barnaby.',
    },
    lunar_cleave: {
      first: 'No hiding on the margins.',
    },
  },
  boss_maw_leviathan: {
    lantern_ring_gate: {
      first: 'Follow the lamp.',
    },
    jaw_snap_barrage: {
      first: 'The trench closes.',
    },
  },
  boss_solarius_light: {
    prism_relays: {
      first: 'Align the glass.',
    },
    pendulum_curtain: {
      first: 'Keep time with the choir.',
    },
    halo_ricochet: {
      first: 'Light returns from every wall.',
    },
  },
  boss_vault_king: {
    coin_cascade: {
      first: 'Release the mint.',
    },
    vault_lockbox: {
      first: 'Collateral seized.',
    },
    treasury_dial: {
      first: 'Balance the books.',
    },
  },
};

export function getBossSpecialAttackChatter(
  bossKind: ActBossKind,
  attackId: string,
  castIndex = 0
): RadioTransmission | null {
  // Only call out each signature boss attack on its first cast per encounter to avoid mid-fight spam.
  if (castIndex > 0) return null;
  const spec = BOSS_SPECIAL_ATTACK_LINES[bossKind]?.[attackId];
  if (!spec) return null;
  return {
    id: `${bossKind}_${attackId}_${castIndex}_${Date.now()}`,
    priority: 'event',
    lines: [
      {
        speaker: BOSS_KIND_TO_SPEAKER[bossKind],
        text: spec.first,
        durationSec: 2.6,
      },
    ],
  };
}
