/** The letters Odile never opened (docs/plans/long-term/STORY.md, section 7). */
import type { PostScene, SceneLine } from './sceneTypes';
import { say } from './sceneTypes';

const VIA = 'A letter, postage due';

const TEXT = {
  letter_1: 'Odile. Strike the Calloway boy off. He says he will live. I am less sure about me. Please feed the pup.',
  letter_2: 'Ordered the teeth again. Third time. If they are lost once more I will start whittling.',
  letter_3: 'She asked what I miss. I said toast. That was not the truth, but it was not a lie.',
  letter_4: 'They tune by ear up there. Mine is not what it was. If anyone asks, blame the damp.',
  letter_5:
    'If you are reading these in order, you have been patient with an old fool. The key is yours. So is the word no.',
} as const;

export type LetterId = keyof typeof TEXT;

export const letterLine = (id: LetterId): SceneLine => ({
  ...say('buster_hound', TEXT[id], id === 'letter_5' ? 'To Barnaby, care of the Post' : VIA),
  soundCue: 'paper_rustle',
});

export const isLetter = (beat: string): beat is LetterId => beat in TEXT;

export const getLetterScene = (id: LetterId): PostScene => ({
  id,
  title: `Postage Due, ${id.slice(-1)}`,
  beats: [id],
  lines: [letterLine(id)],
});
