import type { RadioSpeakerId } from '../radioChatter';
import type { MetaSaveState } from '../types';

export interface SceneLine {
  /** Null for a line of narration. */
  speaker: RadioSpeakerId | null;
  text: string;
  /** How the words reach the desk when the speaker is not in the room. */
  via?: string;
  /** Shown above the words from this line until another line changes it. */
  picture?: ScenePictureId;
}

export type ScenePictureId = 'platform' | 'kitchen';

export interface PostScene {
  id: string;
  title: string;
  /** Beats this scene settles. The merged first-win scene settles two. */
  beats: readonly string[];
  lines: readonly SceneLine[];
  /** The first win: the desk is cleared and the whole chart rolls out. */
  unrollsChart?: boolean;
}

export const say = (speaker: RadioSpeakerId, text: string, via?: string): SceneLine => ({
  speaker,
  text,
  ...(via ? { via } : {}),
});

export const narrate = (text: string, picture?: ScenePictureId): SceneLine => ({
  speaker: null,
  text,
  ...(picture ? { picture } : {}),
});

export const played = (meta: MetaSaveState, beat: string): boolean => meta.playedBeats.includes(beat);
