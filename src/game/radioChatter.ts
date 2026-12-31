import { isBossKind, type BossKind } from './enemies/enemyMeta';
import type { EnemyKind } from './engineState';
import { PILOT_BOSS_MEETINGS } from './story/bossMeetings';

type CrestId = 'post' | 'underwriters' | 'treasury' | 'rook';

export type RadioSpeakerId =
  | 'barnaby'
  | 'sgt_bruiser'
  | 'pippa_spark'
  | 'dr_mottle'
  | 'tilda_tock'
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
    portraitUrl: './src/assets/images/portrait_sgt_bruiser_square_1798526798466.jpg',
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
    portraitUrl: './src/assets/images/portrait_pippa_spark_square_1798526798788.jpg',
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
    portraitUrl: './src/assets/images/portrait_dr_mottle_square_1798526800519.jpg',
    initials: 'DM',
    borderHex: '#4ADE80',
    nameHex: '#BBF7D0',
    chirpPitchHz: 540,
    chirpVoice: 'hero',
  },
  tilda_tock: {
    id: 'tilda_tock',
    name: 'Tilda Tock',
    role: 'Clockmaker',
    portraitUrl: './src/assets/images/portrait_tilda_tock_square_1798700000000.jpg',
    initials: 'TT',
    borderHex: '#A78BFA',
    nameHex: '#DDD6FE',
    chirpPitchHz: 690,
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
    portraitUrl: './src/assets/images/portrait_ignis_vulcan_v2_1798491900000.jpg',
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
        text: 'Back again without paying, terrier? Sound the horns!',
      },
      {
        speaker: 'baron_whiskers',
        text: 'Same scruffy plane, same unpaid bill. Man the guns!',
      },
    ],
    phase2: [
      {
        speaker: 'baron_whiskers',
        text: 'Full steam ahead! Bring out the big guns!',
      },
    ],
    phase3: [
      {
        speaker: 'baron_whiskers',
        text: 'You dented my ship! Fire everything!',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: "Airship's down. Shame, it was a nice one.",
      },
      {
        speaker: 'baron_whiskers',
        text: 'Not again! Do you know what this ship costs?',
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
        text: 'You tear my curtains every time you visit. Come closer.',
      },
    ],
    phase2: [
      {
        speaker: 'arachne',
        text: 'Clumsy. More webs, children.',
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
        text: 'Out of the webs. Let’s go before she makes more.',
      },
      {
        speaker: 'arachne',
        text: 'Dog hair, all over my silk. Dreadful guest.',
      },
    ],
  },
  boss_ignis: {
    introStoryId: 'boss_ignis_intro',
    defeatStoryId: 'boss_ignis_defeat',
    repeatIntros: [
      {
        speaker: 'ignis',
        text: "Back for more, terrier? Let's see how much heat you can take.",
      },
      {
        speaker: 'ignis',
        text: "Light the fires. The little dog's back.",
      },
    ],
    phase2: [
      {
        speaker: 'ignis',
        text: 'Tough little thing. Turn up the heat!',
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
        text: 'That’s his fires out. Good fight.',
      },
      {
        speaker: 'ignis',
        text: 'Take what you want and get out of my foundry.',
      },
    ],
  },
  boss_purrdition: {
    introStoryId: 'boss_purrdition_intro',
    defeatStoryId: 'boss_purrdition_defeat',
    repeatIntros: [
      {
        speaker: 'purrdition',
        text: 'You again, and uninvited. Strike up the organ!',
      },
      {
        speaker: 'purrdition',
        text: 'The dirty hound is back to scratch my floors.',
      },
    ],
    phase2: [
      {
        speaker: 'purrdition',
        text: 'You chipped my crown. Unforgivable.',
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
        text: 'Show’s over. Compass still points straight down.',
      },
      {
        speaker: 'purrdition',
        text: 'Take what you want, and do not touch the candles.',
      },
    ],
  },
  boss_nyx_void: {
    introStoryId: 'boss_nyx_void_intro',
    defeatStoryId: 'boss_nyx_void_defeat',
    repeatIntros: [
      {
        speaker: 'nyx_void',
        text: 'Back again, Barnaby? I’m ready for you this time.',
      },
      {
        speaker: 'barnaby',
        text: 'Just passing through, Nyx. Try not to scratch the paint.',
      },
    ],
    phase2: [
      {
        speaker: 'nyx_void',
        text: 'You still fly like you’re at the circus. Turn the rings.',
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
        text: 'Good flying. It gets harder further down.',
      },
      {
        speaker: 'barnaby',
        text: "That's Nyx down. Still can't believe she kept a grudge for four years.",
      },
    ],
  },
  boss_maw_leviathan: {
    introStoryId: 'boss_charybdis_intro',
    defeatStoryId: 'boss_charybdis_defeat',
    repeatIntros: [
      {
        speaker: 'charybdis',
        text: 'The little wings come back to the deep.',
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
        text: 'The deep lets you go, this time.',
      },
    ],
  },
  boss_solarius_light: {
    introStoryId: 'boss_solarius_light_intro',
    defeatStoryId: 'boss_solarius_light_defeat',
    repeatIntros: [
      {
        speaker: 'solarius',
        text: 'The bells told me you were coming, little hound. Let us see how you fly today.',
      },
      {
        speaker: 'barnaby',
        text: 'Morning, Solarius. Ready for another choir practice.',
      },
    ],
    phase2: [
      {
        speaker: 'solarius',
        text: 'Set the mirrors. Leave no shadow anywhere.',
      },
    ],
    phase3: [
      {
        speaker: 'solarius',
        text: 'All the light we have! Show us how a mail hound flies.',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'barnaby',
        text: 'That sounded good today, Solarius. Keep it going until I’m back.',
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
        text: 'Your debt has grown, hound. Time to pay.',
      },
      {
        speaker: 'barnaby',
        text: "Never met a safe that couldn't use a few holes.",
      },
    ],
    phase2: [
      {
        speaker: 'vault_king',
        text: 'Shut the vault doors! Turn the great dial!',
      },
    ],
    phase3: [
      {
        speaker: 'vault_king',
        text: 'Open every vault. Bury him in gold!',
      },
    ],
    repeatDefeats: [
      {
        speaker: 'vault_king',
        text: 'We are closed. Stay away from my gold.',
      },
      {
        speaker: 'barnaby',
        text: "The vault's open. Good payday.",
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
        text: 'Last hand. Everything I have goes on the table.',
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
      first: 'Stand back! Release the giant yarn ball!',
    },
  },
  boss_arachne: {
    silk_loom_trap: {
      first: 'Hold still. Let me take your measure.',
    },
    brood_hatch: {
      first: 'Wake up, little ones. Bite his tail.',
    },
  },
  boss_ignis: {
    crucible_slam: {
      first: 'Mind your heads! Hot iron coming down!',
    },
    tectonic_caldera: {
      first: "The floor's splitting! Hah!",
    },
  },
  boss_purrdition: {
    crimson_lightning: {
      first: 'Lightning! Burn him out of my church!',
    },
    bone_cage_smash: {
      first: 'Nowhere to run. Down comes the cage!',
    },
  },
  boss_nyx_void: {
    void_wells: {
      first: 'Come here.',
    },
    astrolabe_beams: {
      first: 'Rings, turn. Light them up.',
    },
    rift_step: {
      first: 'Behind you, Barnaby.',
    },
    lunar_cleave: {
      first: 'No hiding at the edges.',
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
      first: 'Turn the mirrors.',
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
      first: 'Coins! All of them!',
    },
    vault_lockbox: {
      first: 'I shall take that.',
    },
    treasury_dial: {
      first: 'Time to pay up.',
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
