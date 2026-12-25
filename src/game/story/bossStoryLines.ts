/**
 * Boss radio that depends on how far the story has got
 * (docs/plans/long-term/STORY.md, sections 9 and 10).
 */
import type { ActBossKind, RadioTransmission } from '../radioChatter';
import type { StarterPlaneId } from '../types';

export interface StorySoFar {
  playedBeats: readonly string[];
  totalWins: number;
  planeId: StarterPlaneId;
}

const NYX_OPENS = {
  start: 'Barnaby. Still flying out of formation. Turn round.',
  S2: 'Did you ask? No. You brought guns instead.',
  S3: 'So the weaver talked. Then you know which way he was going.',
};
const NYX_LEAVES = {
  S2: 'Ask the postmistress why she never sent a search party.',
  S3: 'Always down. Leave that compass with me and go home, Barnaby.',
};
const NYX_LEAVES_GUEST = {
  S2: NYX_LEAVES.S2,
  S3: 'Always down. Tell the pup to leave that compass with me.',
};

/** Her parting shot on the first win ever. It sets up scene S2, so it always plays. */
const FIRST_WIN_TAG = 'You want your uncle? Ask him why he never came home.';
const FIRST_WIN_TAG_GUEST = 'Tell the pup to ask his uncle why he never came home.';

/** The Vault King's real lines give scene S6 away, so he stays vague until S3 has played. */
const VAULT_KING_VAGUE = {
  intro: 'State your business, hound. Briefly. We bill by the minute.',
  defeat: 'The account stays open.',
};

function nyxStage(story: StorySoFar): 'start' | 'S2' | 'S3' {
  if (story.playedBeats.includes('S3')) return 'S3';
  return story.playedBeats.includes('S2') ? 'S2' : 'start';
}

/** True when the boss must not play a first-meeting script yet, nor count it as heard. */
export function holdsFirstMeeting(bossKind: ActBossKind, story: StorySoFar): boolean {
  return (
    bossKind === 'boss_vault_king' &&
    story.planeId === 'terrier' &&
    !story.playedBeats.includes('S3')
  );
}

/** Swaps in the line that fits the story. Other transmissions pass through unchanged. */
export function voiceForStory(
  tx: RadioTransmission,
  bossKind: ActBossKind,
  moment: 'intro' | 'intro_again' | 'defeat' | 'defeat_again',
  story: StorySoFar
): RadioTransmission {
  const isGuest = story.planeId !== 'terrier';
  if (holdsFirstMeeting(bossKind, story)) {
    const text = moment.startsWith('intro') ? VAULT_KING_VAGUE.intro : VAULT_KING_VAGUE.defeat;
    return { ...tx, lines: [{ speaker: 'vault_king', text }] };
  }
  if (bossKind !== 'boss_nyx_void') return tx;

  const stage = nyxStage(story);
  if (moment === 'intro_again') {
    const text = isGuest ? NYX_OPENS[stage].replace('Barnaby', 'Hound') : NYX_OPENS[stage];
    return { ...tx, lines: [{ speaker: 'nyx_void', text }] };
  }
  if (moment === 'defeat' || moment === 'defeat_again') {
    if (story.totalWins === 0 || stage === 'start') {
      return {
        ...tx,
        lines: [{ speaker: 'nyx_void', text: isGuest ? FIRST_WIN_TAG_GUEST : FIRST_WIN_TAG }],
      };
    }
    const lines = isGuest ? NYX_LEAVES_GUEST : NYX_LEAVES;
    return { ...tx, lines: [{ speaker: 'nyx_void', text: lines[stage] }] };
  }
  return tx;
}
