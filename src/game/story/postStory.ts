/**
 * Story scenes at the Winghound Post (docs/plans/long-term/STORY.md, sections 5 to 8).
 *
 * Scenes are triggered by the state of the save, never by "just happened", so a scene that was
 * missed or is written later still plays on the next landing. One scene per landing.
 * Until S9 nobody says Keeper, key or winding, and until S5 or S6 nothing proves Buster is alive.
 */
import { FLIGHT_LOGS, getFlightLog, type FlightLogId } from '../challenges/flightLogs';
import { getChartPage, hasBeaten, isRestored } from '../meta/chartPages';
import type { MetaSaveState, StarterPlaneId } from '../types';
import { getLetterScene, isLetter, type LetterId } from './letters';
import { isMainBeat, MAIN_SCENES, type MainBeat } from './mainScenes';
import { getArcScene, getDueArc, getJoinScene, NOTEBOOK } from './pilotScenes';
import { narrate, played, type PostScene, say, type SceneLine } from './sceneTypes';

export type { PostScene, SceneLine } from './sceneTypes';

const S1: PostScene = {
  id: 'S1',
  title: 'The Dispatch Desk',
  beats: ['S1'],
  lines: [
    say('odile_fairweather', "You came back in more pieces than you left. Sit. The kettle's on."),
    say('barnaby', "Buster's compass has always sat a bit low. Tonight it dropped like a stone."),
    say('odile_fairweather', 'He kept a chart in this drawer. Somebody tore out all but the corner, four years back.'),
    say('barnaby', "Nyx. She ran me into a pylon at the '28 Derby, and by winter she was gone and so were his charts."),
    say('odile_fairweather', "Somebody. Bring me what you find out there and we'll put it back together."),
  ],
};

const UNROLL = narrate('Four more sheets roll out across the desk, nearly all of them torn.');

const S2: PostScene = {
  id: 'S2',
  title: 'Clear the Table',
  beats: ['S2'],
  unrollsChart: true,
  lines: [
    say('barnaby', 'She said to ask him why he never came home. Like he could answer.'),
    say('odile_fairweather', 'Drink your tea.'),
    say('barnaby', 'Odile.'),
    say('odile_fairweather', "There's more of this chart than I let on. Clear the table."),
    UNROLL,
  ],
};

const S2_AFTER_EARLY_PAGES: PostScene = {
  ...S2,
  lines: S2.lines.map((l) =>
    l.text.startsWith("There's more of this chart")
      ? say('odile_fairweather', 'That was not all of the chart. Clear the table.')
      : l
  ),
};

/** A win on the very first run plays both openings as one. */
const S1_S2: PostScene = {
  id: 'S2',
  title: 'Clear the Table',
  beats: ['S1', 'S2'],
  unrollsChart: true,
  lines: [
    say('odile_fairweather', "First time out, and down in one piece. Sit. The kettle's on."),
    say('barnaby', "Buster's compass pulled me straight down, Odile. And Nyx was sitting at the bottom of it."),
    say('odile_fairweather', 'Was she.'),
    say('barnaby', 'She said to ask him why he never came home. Like he could answer.'),
    say('odile_fairweather', "Clear the table, dear. There's a chart, or there was. She left me the corner."),
    UNROLL,
  ],
};

const S3: PostScene = {
  id: 'S3',
  title: 'Forty Yards of Line',
  beats: ['S3'],
  lines: [
    say(
      'arachne',
      'Your uncle was the only guest who ever knocked. He bought forty yards of my strongest line. I forget the year. The children were small.',
      'A letter, on very fine paper'
    ),
    say('arachne', 'I asked what he meant to hang with it. He said, "A tune, ma\'am."', 'A letter, on very fine paper'),
    say('barnaby', 'I thought he was exploring.'),
    say('odile_fairweather', 'Forty yards of line, dear. That is not a visit. That is a delivery.'),
  ],
};

/** What another pilot adds when they were the one who landed. */
const GUEST_LINES: Partial<Record<string, Partial<Record<StarterPlaneId, SceneLine>>>> = {
  S2: {
    broadhead: say('sgt_bruiser', "I'd like to hear him answer it."),
    swift: say('pippa_spark', 'She went quiet after. She never goes quiet.'),
    moth: say('dr_mottle', 'A rhetorical question, one hopes.'),
  },
  S3: {
    broadhead: say('sgt_bruiser', 'Forty yards is a heavy load. He should have asked for an escort.'),
    swift: say('pippa_spark', "Forty yards? That's a big string."),
    moth: say('dr_mottle', 'Load-bearing silk. I should like the formula.'),
  },
  S4: {
    broadhead: say('sgt_bruiser', 'Knew a bugler like that. Never knew when to stop.'),
    swift: say('pippa_spark', 'I want to hear it. Is that bad?'),
    moth: say('dr_mottle', 'Bell bronze, under all that lead. I owe him an apology.'),
  },
  S5: {
    broadhead: say('sgt_bruiser', 'He was working. And I wrote him a eulogy.'),
    swift: say('pippa_spark', 'Rook knew? Rook?'),
    moth: say('dr_mottle', 'It is hard to be believed. I sympathise.'),
  },
  S6: {
    broadhead: say('sgt_bruiser', "He's short of parts. Say where and I'll carry them."),
    swift: say('pippa_spark', "You don't wear out four hundred teeth. Something's chewing them."),
    moth: say('dr_mottle', 'This spring. Then he is in need now.'),
  },
  S7: {
    broadhead: say('sgt_bruiser', 'So we put it back.'),
    swift: say('pippa_spark', "So that's why my pockets are always empty."),
    moth: say('dr_mottle', 'I dissolved four. I shall need to sit down.'),
  },
  S8: {
    broadhead: say('sgt_bruiser', 'Felt a barrage through a mountain once. That was quieter.'),
    swift: say('pippa_spark', "I don't want to go fast near it."),
    moth: say('dr_mottle', 'I tried to guess its weight by ear. I stopped at mountains.'),
  },
  S9: {
    broadhead: say('sgt_bruiser', 'For life. And he never said a word to his own escort.'),
    swift: say('pippa_spark', 'I said there was a spring in it. I was nine.'),
    moth: say('dr_mottle', 'Every three hours. No wonder he is flat.'),
  },
};

/** Each main beat after the first win: what it waits for. S5 and S6 may arrive late. */
const BEAT_WAITS_FOR: readonly [MainBeat | 'S3', (meta: MetaSaveState) => boolean][] = [
  ['S3', (m) => hasBeaten(m, 'boss_arachne')],
  ['S4', (m) => played(m, 'S3') && hasBeaten(m, 'boss_purrdition')],
  ['S5', (m) => played(m, 'S3') && hasBeaten(m, 'boss_rook')],
  ['S6', (m) => played(m, 'S3') && hasBeaten(m, 'boss_vault_king')],
  ['S7', (m) => isRestored(m, 'P22') && played(m, 'S4') && (played(m, 'S5') || played(m, 'S6'))],
  ['S8', (m) => played(m, 'S7') && hasBeaten(m, 'boss_maw_leviathan')],
  ['S9', (m) => played(m, 'S8') && hasBeaten(m, 'boss_solarius_light')],
];

function pickMainScene(meta: MetaSaveState): PostScene | null {
  if (!played(meta, 'S1')) {
    if (meta.totalRuns === 0) return null;
    return meta.totalRuns === 1 && meta.totalWins === 1 ? S1_S2 : S1;
  }
  if (!played(meta, 'S2')) {
    if (meta.totalWins === 0) return null;
    const hadEarlyPages = ['P09', 'C1'].some((id) => meta.restoredPages.includes(id));
    return hadEarlyPages ? S2_AFTER_EARLY_PAGES : S2;
  }
  const beat = BEAT_WAITS_FOR.find(([id, isReady]) => !played(meta, id) && isReady(meta))?.[0];
  if (!beat) return null;
  return beat === 'S3' ? S3 : MAIN_SCENES[beat](meta);
}

function pickLetter(meta: MetaSaveState): PostScene | null {
  if (!played(meta, 'S7')) return null;
  if (!played(meta, 'letter_1') && played(meta, 'S5')) return getLetterScene('letter_1');
  return played(meta, 'letter_2') ? null : getLetterScene('letter_2');
}

/** The scene waiting on the desk for this landing, if any. */
export function getDueScene(meta: MetaSaveState): PostScene | null {
  if (!meta.lastLanding) return null;
  const main = pickMainScene(meta);
  // Restoring The Hum plays everything that was still waiting, then the reveal, in one sitting.
  const isRevealSitting = isRestored(meta, 'P22') && !played(meta, 'S7');
  if (meta.lastLanding.scenePlayed && !(isRevealSitting && main)) return null;
  const scene = main ?? getDueArc(meta) ?? pickLetter(meta);
  if (!scene) return null;
  const guest = GUEST_LINES[scene.id]?.[meta.lastLanding.planeId];
  return guest ? { ...scene, lines: [...scene.lines, guest] } : scene;
}

export function markScenePlayed(meta: MetaSaveState, scene: PostScene): MetaSaveState {
  return {
    ...meta,
    playedBeats: [...new Set([...meta.playedBeats, ...scene.beats])],
    lastLanding: meta.lastLanding ? { ...meta.lastLanding, scenePlayed: true } : null,
  };
}

const PAGE_LETTERS: Partial<Record<string, LetterId>> = { P24: 'letter_3', P27: 'letter_4' };

/** Plays straight away when a page that brings a pilot or a letter is restored. */
export function getPageScene(pageId: string, meta: MetaSaveState): PostScene | null {
  const letter = PAGE_LETTERS[pageId];
  if (letter) return getLetterScene(letter);
  if (pageId === 'P17' && !played(meta, 'S7')) return NOTEBOOK;
  const pilot = getChartPage(pageId)?.pilot;
  return pilot ? getJoinScene(pilot, meta) : null;
}

/** What a cleared log says when the story has already moved past it. */
function getClearedLines(id: FlightLogId, meta: MetaSaveState): readonly SceneLine[] {
  if (id === 'C1' && played(meta, 'S11')) {
    return [FLIGHT_LOGS.C1.cleared[0], say('nyx_void', 'Leave it sealed. I know how it goes.')];
  }
  if (id === 'C1' && played(meta, 'S8')) {
    return [
      FLIGHT_LOGS.C1.cleared[0],
      say('odile_fairweather', 'That is one of the eleven. She has seen the hand. She will come to it.'),
    ];
  }
  if (id === 'C7' && played(meta, 'S11')) {
    return [say('rook_calloway', 'I already told you whose idea it was. You just wanted to win it off me.')];
  }
  return FLIGHT_LOGS[id].cleared;
}

/** Plays the first time a flight log is cleared. The last one runs straight into the ending. */
export function getFlightScene(id: FlightLogId, meta: MetaSaveState): PostScene {
  const pilot = getChartPage(id)?.pilot;
  const more = [
    ...(pilot ? [getJoinScene(pilot, meta)] : []),
    ...(id === 'C8' ? [MAIN_SCENES.S10(meta), MAIN_SCENES.S11(meta)] : []),
  ].filter((scene): scene is PostScene => scene !== null);
  return {
    id: `log_${id}`,
    title: FLIGHT_LOGS[id].title,
    beats: [`log_${id}`, ...more.flatMap((scene) => scene.beats)],
    lines: [getClearedLines(id, meta), ...more.map((scene) => scene.lines)].flat(),
  };
}

/** The save as it stood just before a beat played, so old scenes read the same as they did then. */
export function getMetaBefore(meta: MetaSaveState, beat: string): MetaSaveState {
  const at = meta.playedBeats.indexOf(beat);
  return at < 0 ? meta : { ...meta, playedBeats: meta.playedBeats.slice(0, at) };
}

function recallScene(beat: string, meta: MetaSaveState): PostScene | null {
  if (beat === 'S1') return S1;
  if (beat === 'S2') return S2;
  if (beat === 'S3') return S3;
  const then = getMetaBefore(meta, beat);
  if (isMainBeat(beat)) return MAIN_SCENES[beat](then);
  if (isLetter(beat)) return getLetterScene(beat);
  if (beat.startsWith('join_')) return getJoinScene(beat.slice('join_'.length) as StarterPlaneId, then);
  const log = beat.startsWith('log_') ? getFlightLog(beat.slice('log_'.length)) : undefined;
  if (log) {
    return { id: beat, title: log.title, beats: [beat], lines: getClearedLines(log.id, then) };
  }
  return getArcScene(beat);
}

/** Everything seen so far, in the order it was seen. */
export function getLogbook(meta: MetaSaveState): PostScene[] {
  const scenes: PostScene[] = [];
  for (const beat of meta.playedBeats) {
    if (meta.firstRunWon && (beat === 'S1' || beat === 'S2')) {
      if (beat === 'S1') scenes.push(S1_S2);
      continue;
    }
    const scene = recallScene(beat, meta);
    if (scene) scenes.push(scene);
  }
  return scenes;
}
