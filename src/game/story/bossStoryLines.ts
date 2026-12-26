/**
 * Boss radio that depends on how far the story has got
 * (docs/plans/long-term/STORY.md, sections 9 and 10).
 */
import type { ActBossKind, RadioSpeakerId, RadioTransmission } from '../radioChatter';
import type { StarterPlaneId } from '../types';

export interface StorySoFar {
  playedBeats: readonly string[];
  totalWins: number;
  planeId: StarterPlaneId;
}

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
const FIRST_WIN_TAG = 'You want your uncle? Ask him why he never came home.';
const FIRST_WIN_TAG_GUEST = 'Tell the pup to ask his uncle why he never came home.';

/** Bosses whose real lines give a scene away stay vague until the beat before it has played. */
const VAGUE: Partial<
  Record<ActBossKind, { until: string; speaker: RadioSpeakerId; intro: string; defeat: string }>
> = {
  boss_vault_king: {
    until: 'S3',
    speaker: 'vault_king',
    intro: 'State your business, hound. Briefly. We bill by the minute.',
    defeat: 'The account stays open.',
  },
  boss_maw_leviathan: {
    until: 'S7',
    speaker: 'charybdis',
    intro: 'Softly, spark.',
    defeat: 'Mind how you go.',
  },
  boss_solarius_light: {
    until: 'S8',
    speaker: 'solarius',
    intro: 'Who let a mail plane into the choir?',
    defeat: 'You came in on pitch. I did not expect that.',
  },
};

/** The parting line that sets up a scene. Every pilot hears it until that scene has played. */
const TAGS: Partial<
  Record<ActBossKind, { after: string; before: string; speaker: RadioSpeakerId; text: string }>
> = {
  boss_maw_leviathan: {
    after: 'S7',
    before: 'S8',
    speaker: 'charybdis',
    text: 'Hush. You will wake it.',
  },
  boss_solarius_light: {
    after: 'S8',
    before: 'S9',
    speaker: 'solarius',
    text: 'The Keeper is flat by a quarter tone, hound. He has been since the winter. I ought to have said.',
  },
};

const getNyxStage = (story: StorySoFar): NyxStage =>
  STAGES.find((beat) => story.playedBeats.includes(beat)) ?? 'start';

/** True when the boss must not play a first-meeting script yet, nor count it as heard. */
export function holdsFirstMeeting(bossKind: ActBossKind, story: StorySoFar): boolean {
  const vague = VAGUE[bossKind];
  return vague !== undefined && story.planeId === 'terrier' && !story.playedBeats.includes(vague.until);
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
    return { ...tx, lines: [{ speaker: vague.speaker, text: isIntro ? vague.intro : vague.defeat }] };
  }
  const tag = TAGS[bossKind];
  if (tag && !isIntro && has(tag.after) && !has(tag.before)) {
    return { ...tx, lines: [{ speaker: tag.speaker, text: tag.text }] };
  }
  if (bossKind !== 'boss_nyx_void') return tx;

  const stage = getNyxStage(story);
  if (moment === 'intro_again') {
    const lines = (isGuest ? NYX_OPENS_GUEST[stage] : undefined) ?? NYX_OPENS[stage];
    return { ...tx, lines: lines.map((text) => ({ speaker: 'nyx_void', text })) };
  }
  if (!isIntro) {
    const text =
      story.totalWins === 0 || stage === 'start'
        ? isGuest ? FIRST_WIN_TAG_GUEST : FIRST_WIN_TAG
        : ((isGuest ? NYX_LEAVES_GUEST[stage] : undefined) ?? NYX_LEAVES[stage]);
    return { ...tx, lines: [{ speaker: 'nyx_void', text }] };
  }
  return tx;
}
