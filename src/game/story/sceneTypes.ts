import type { PortraitMood, RadioSpeakerId } from '../radioChatter';
import type { MetaSaveState } from '../types';

export type SceneSoundCue = 'compass_hum' | 'paper_rustle';

export interface SceneLine {
  /** Null for a line of narration. */
  speaker: RadioSpeakerId | null;
  text: string;
  /** How the words reach the desk when the speaker is not in the room. */
  via?: string;
  /** Shown above the words from this line until another line changes it. */
  picture?: ScenePictureId;
  /** Optional portrait expression mood for speakers with expression variants. */
  mood?: PortraitMood;
  /** Optional subtle tactile story sound cue triggered when this line appears. */
  soundCue?: SceneSoundCue;
}

export type ScenePictureId =
  | 'platform'
  | 'kitchen'
  | 'compass_dusk'
  | 'cellar_letters'
  | 'square_hole';

/** The closing page after the last scene. */
export interface StoryCredits {
  watch: readonly { speaker: RadioSpeakerId; shift: string }[];
  runs: number;
  bosses: number;
}

export interface PostScene {
  id: string;
  title: string;
  /** Beats this scene settles. The merged first-win scene settles two. */
  beats: readonly string[];
  lines: readonly SceneLine[];
  /** The first win: the desk is cleared and the whole chart rolls out. */
  unrollsChart?: boolean;
  /** Set on the ending: "The End" follows the last line, also when the scene is skipped. */
  credits?: StoryCredits;
}

export const say = (
  speaker: RadioSpeakerId,
  text: string,
  via?: string,
  mood?: PortraitMood
): SceneLine => ({
  speaker,
  text,
  ...(via ? { via } : {}),
  ...(mood ? { mood } : {}),
});

export const narrate = (
  text: string,
  picture?: ScenePictureId,
  soundCue?: SceneSoundCue
): SceneLine => ({
  speaker: null,
  text,
  ...(picture ? { picture } : {}),
  ...(soundCue ? { soundCue } : {}),
});

export const played = (meta: MetaSaveState, beat: string): boolean => meta.playedBeats.includes(beat);
