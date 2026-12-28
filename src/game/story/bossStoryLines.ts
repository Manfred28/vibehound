/**
 * Boss radio that depends on how far the story has got
 * (docs/plans/long-term/STORY.md, sections 9 and 10).
 *
 * Priority order:
 * 1. Held / pre-gate 2-line contact (Vault King pre-S3, Charybdis pre-S7, Solarius pre-S8 or post-S11)
 * 2. Mandatory story-tag defeat (Nyx first win ever, Charybdis S7→S8, Solarius S8→S9)
 * 3. Nyx evolving story stages (S2..S11, including post-S9 "For four years I thought that was about the race.")
 * 4. 4-Tier boss rematch escalation across all 9 bosses on repeat encounters
 */
import type { ActBossKind, RadioLine, RadioSpeakerId, RadioTransmission } from '../radioChatter';
import type { BossKindId, StarterPlaneId } from '../types';
import { getBossRematchLines } from './bossMeetings';

export interface StorySoFar {
  playedBeats: readonly string[];
  totalWins: number;
  planeId: StarterPlaneId;
  bossKills?: Partial<Record<BossKindId, number>>;
}

const PILOT_SPEAKER_BY_PLANE: Record<StarterPlaneId, RadioSpeakerId> = {
  terrier: 'barnaby',
  broadhead: 'sgt_bruiser',
  swift: 'pippa_spark',
  moth: 'dr_mottle',
};

type NyxStage = 'start' | 'S2' | 'S3' | 'S7' | 'S8' | 'S9' | 'S11';
const STAGES: readonly NyxStage[] = ['S11', 'S9', 'S8', 'S7', 'S3', 'S2'];

const NYX_OPENS: Record<NyxStage, readonly string[]> = {
  start: ['Barnaby. Still flying out of formation. Turn round.'],
  S2: ['Did you ask? No. You brought guns instead.'],
  S3: ['So the weaver talked. Then you know which way he was going.'],
  S7: ['You shake it loose a piece at a time. At least I do it on purpose.'],
  S8: ["The helm's gone deaf again. I'm sorry about this."],
  S9: [
    'They asked me first. I want that on the record.',
    "I didn't cut you up at the third pylon, Barnaby. I saw it tick.",
  ],
  S11: ['New hand on the watch? Past me first.'],
};

/** Only the lines that would make no sense to another pilot. */
const NYX_OPENS_GUEST: Partial<Record<NyxStage, readonly string[]>> = {
  start: ['Hound. Still flying out of formation. Turn round.'],
  S9: ['They asked me first. I want that on the record.'],
};

const NYX_LEAVES: Record<Exclude<NyxStage, 'start'>, string> = {
  S2: 'Ask the postmistress why she never sent a search party.',
  S3: 'Always down. Leave that compass with me and go home, Barnaby.',
  S7: "I'm getting him out. Stand in front of that if you like.",
  S8: "Good. That's one more crate loose. Take it down.",
  S9: "Tell him I'm right behind you.",
  S11: "You'll do. Fridays are mine.",
};

const NYX_LEAVES_GUEST: Partial<Record<NyxStage, string>> = {
  S3: 'Always down. Tell the pup to leave that compass with me.',
};

/** Her parting shot on the first win ever. It sets up scene S2, so it always plays. */
const FIRST_WIN_TAG =
  'Cracked my meridian ring... fine. You want your uncle? Ask him why he never came home.';
const FIRST_WIN_TAG_BY_GUEST: Record<Exclude<StarterPlaneId, 'terrier'>, string> = {
  broadhead: 'Stubborn as boiler plate... tell the pup to ask his uncle why he never came home.',
  swift: 'Hmph. Too quick for my sights... fine. Go tell Barnaby to ask his uncle why he never came home.',
  moth: 'Even in the cold you find a reaction... tell Barnaby to ask his uncle why he never came home.',
};

const FIRST_WIN_REPLY: Record<StarterPlaneId, string> = {
  terrier: "Nyx—wait! What's that supposed to mean?!",
  broadhead: 'Rings, stars, tricks. None of it was armour.',
  swift: 'I lapped it! Somebody write that down!',
  moth: 'Even the dark has a boiling point. Remarkable.',
};

/** Bosses whose real lines give a scene away stay vague until the beat before it has played. */
const VAGUE: Partial<
  Record<
    ActBossKind,
    {
      until: string;
      speaker: RadioSpeakerId;
      intro: readonly RadioLine[];
      defeat: readonly RadioLine[];
    }
  >
> = {
  boss_vault_king: {
    until: 'S3',
    speaker: 'vault_king',
    intro: [
      {
        speaker: 'vault_king',
        text: 'State your business, hound. Briefly. The Imperial Sky-Treasury bills trespassers by the minute.',
        mood: 'smug',
      },
      {
        speaker: 'barnaby',
        text: "Just checking a compass reading, Your Majesty. Put it on the Post's tab.",
        mood: 'neutral',
      },
    ],
    defeat: [
      {
        speaker: 'vault_king',
        text: 'My outer vault—scuffed! The account stays open until you learn proper accounting.',
        mood: 'alert',
      },
      {
        speaker: 'barnaby',
        text: "Send the invoice to Odile. She's sharper with a pencil than you are.",
        mood: 'proud',
      },
    ],
  },
  boss_maw_leviathan: {
    until: 'S7',
    speaker: 'charybdis',
    intro: [
      {
        speaker: 'charybdis',
        text: 'Softly, small spark. Everything loose in the sky sinks down to my lantern sooner or later.',
        mood: 'neutral',
      },
      {
        speaker: 'barnaby',
        text: "I'm not wreckage yet, old girl. Just passing through.",
        mood: 'fierce',
      },
    ],
    defeat: [
      {
        speaker: 'charybdis',
        text: 'Sharp teeth for so small a frame. Mind how you go in the dark.',
        mood: 'alert',
      },
      {
        speaker: 'barnaby',
        text: "Something moved right underneath her... I'm getting back to Odile.",
        mood: 'alert',
      },
    ],
  },
  boss_solarius_light: {
    until: 'S8',
    speaker: 'solarius',
    intro: [
      {
        speaker: 'solarius',
        text: 'Who let a soot-streaked mail plane climb into the choir? Mind the bells, little hound.',
        mood: 'smug',
      },
      {
        speaker: 'barnaby',
        text: "Compass flipped straight up, Your Grace. Don't blame the pilot—blame the magnet.",
        mood: 'neutral',
      },
    ],
    defeat: [
      {
        speaker: 'solarius',
        text: 'You came in on pitch, pilot. I did not expect that.',
        mood: 'proud',
      },
      {
        speaker: 'barnaby',
        text: 'Every bell up here is vibrating with my compass. Odile needs to hear this.',
        mood: 'alert',
      },
    ],
  },
};

/** The parting line that sets up a scene. Every pilot hears it until that scene has played. */
const TAGS: Partial<
  Record<
    ActBossKind,
    {
      after: string;
      before: string;
      speaker: RadioSpeakerId;
      text: string;
      replyByPlane: Record<StarterPlaneId, string>;
    }
  >
> = {
  boss_maw_leviathan: {
    after: 'S7',
    before: 'S8',
    speaker: 'charybdis',
    text: 'Hush. You will wake it.',
    replyByPlane: {
      terrier: "Wait—the whole trench just rolled over. That wasn't her...",
      broadhead: 'Whole canyon just groaned under us. Odile needs to hear this.',
      swift: 'Whoa—did the dark just move underneath her?!',
      moth: 'That was not the leviathan. Something immense just shifted below.',
    },
  },
  boss_solarius_light: {
    after: 'S8',
    before: 'S9',
    speaker: 'solarius',
    text: 'The Keeper is flat by a quarter tone, hound. He has been since the winter. I ought to have said.',
    replyByPlane: {
      terrier: "The Keeper...? Buster's been down there holding that note since winter?!",
      broadhead: 'The Keeper—since winter. Flying this straight back to Odile.',
      swift: 'Wait—Keeper?! Hold everything, Barnaby needs to hear that word!',
      moth: 'Flat by a quarter tone since winter... oh, my word. Back to the Post at once.',
    },
  },
};

const getNyxStage = (story: StorySoFar): NyxStage =>
  STAGES.find((beat) => story.playedBeats.includes(beat)) ?? 'start';

/** True when the boss must not play a first-meeting script yet, nor count it as heard. */
export function holdsFirstMeeting(bossKind: ActBossKind, story: StorySoFar): boolean {
  const vague = VAGUE[bossKind];
  return vague !== undefined && story.planeId === 'terrier' && !story.playedBeats.includes(vague.until);
}

/** True when defeating this boss carries a mandatory story-advancing parting exchange that should pause combat. */
export function hasMandatoryDefeatTag(bossKind: ActBossKind, story: StorySoFar): boolean {
  const has = (beat: string) => story.playedBeats.includes(beat);
  if (bossKind === 'boss_nyx_void' && (story.totalWins === 0 || getNyxStage(story) === 'start')) {
    return true;
  }
  const tag = TAGS[bossKind];
  if (tag && has(tag.after) && !has(tag.before)) {
    return true;
  }
  return false;
}

/** Swaps in the line that fits the story. Other transmissions pass through unchanged. */
export function voiceForStory(
  tx: RadioTransmission,
  bossKind: ActBossKind,
  moment: 'intro' | 'intro_again' | 'defeat' | 'defeat_again',
  story: StorySoFar
): RadioTransmission {
  const isGuest = story.planeId !== 'terrier';
  const isIntro = moment.startsWith('intro');
  const has = (beat: string) => story.playedBeats.includes(beat);
  const vague = VAGUE[bossKind];
  // Solarius asks whether Buster knows we are coming, which is no use once he is home.
  const isTooLate = bossKind === 'boss_solarius_light' && moment === 'intro' && !isGuest && has('S11');
  if (vague && (holdsFirstMeeting(bossKind, story) || isTooLate)) {
    return { ...tx, lines: [...(isIntro ? vague.intro : vague.defeat)] };
  }

  const tag = TAGS[bossKind];
  if (tag && !isIntro && has(tag.after) && !has(tag.before)) {
    return {
      ...tx,
      lines: [
        { speaker: tag.speaker, text: tag.text, mood: 'alert' },
        {
          speaker: PILOT_SPEAKER_BY_PLANE[story.planeId],
          text: tag.replyByPlane[story.planeId],
          mood: 'alert',
        },
      ],
    };
  }

  if (bossKind === 'boss_nyx_void') {
    const stage = getNyxStage(story);
    if (moment === 'intro_again') {
      const lines = (isGuest ? NYX_OPENS_GUEST[stage] : undefined) ?? NYX_OPENS[stage];
      return { ...tx, lines: lines.map((text) => ({ speaker: 'nyx_void', text })) };
    }
    if (!isIntro) {
      if (story.totalWins === 0 || stage === 'start') {
        const nyxLine = isGuest
          ? FIRST_WIN_TAG_BY_GUEST[story.planeId as Exclude<StarterPlaneId, 'terrier'>]
          : FIRST_WIN_TAG;
        return {
          ...tx,
          lines: [
            { speaker: 'nyx_void', text: nyxLine, mood: 'alert' },
            {
              speaker: PILOT_SPEAKER_BY_PLANE[story.planeId],
              text: FIRST_WIN_REPLY[story.planeId],
              mood: 'alert',
            },
          ],
        };
      }
      const text = (isGuest ? NYX_LEAVES_GUEST[stage] : undefined) ?? NYX_LEAVES[stage];
      // Post-S9 repeat defeat carries Barnaby's realization about the 1928 race.
      if (!isGuest && stage === 'S9' && moment === 'defeat_again') {
        return {
          ...tx,
          lines: [
            { speaker: 'nyx_void', text, mood: 'neutral' },
            {
              speaker: 'barnaby',
              text: 'For four years I thought that was about the race.',
              mood: 'neutral',
            },
          ],
        };
      }
      return { ...tx, lines: [{ speaker: 'nyx_void', text }] };
    }
    return tx;
  }

  // 4-Tier rematch escalation on repeat encounters when caller provides bossKills (or non-empty base lines).
  if (
    (moment === 'intro_again' || moment === 'defeat_again') &&
    (story.bossKills !== undefined || tx.lines.length > 0)
  ) {
    return {
      ...tx,
      lines: getBossRematchLines(
        bossKind,
        moment,
        story.planeId,
        story.playedBeats,
        story.bossKills
      ),
    };
  }

  return tx;
}
