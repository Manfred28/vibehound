/**
 * Story scenes at the Winghound Post (docs/plans/long-term/STORY.md, sections 5 to 8).
 *
 * Scenes are triggered by the state of the save, never by "just happened", so a scene that was
 * missed or is written later still plays on the next landing. One scene per landing.
 * Until S9 nobody says Keeper, key or winding, and until S5 or S6 nothing proves Buster is alive.
 */
import { FLIGHT_LOGS, getFlightLog, type FlightLogId } from '../challenges/flightLogs';
import { getChartPage, hasBeaten } from '../meta/chartPages';
import type { RadioSpeakerId } from '../radioChatter';
import type { MetaSaveState, StarterPlaneId } from '../types';

export interface SceneLine {
  /** Null for a line of narration. */
  speaker: RadioSpeakerId | null;
  text: string;
  /** How the words reach the desk when the speaker is not in the room. */
  via?: string;
}

export interface PostScene {
  id: string;
  title: string;
  /** Beats this scene settles. The merged first-win scene settles two. */
  beats: readonly string[];
  lines: readonly SceneLine[];
  /** The first win: the desk is cleared and the whole chart rolls out. */
  unrollsChart?: boolean;
}

const say = (speaker: RadioSpeakerId, text: string, via?: string): SceneLine => ({
  speaker,
  text,
  ...(via ? { via } : {}),
});
const narrate = (text: string): SceneLine => ({ speaker: null, text });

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

const S5: PostScene = {
  id: 'S5',
  title: 'An Honest Bluff',
  beats: ['S5'],
  lines: [
    say('rook_calloway', 'You want to know why he struck me off? I followed him down. Saw him, clear as brass. Sleeves rolled up. Working.'),
    say('barnaby', 'Alive.'),
    say('barnaby', 'Where?'),
    say('rook_calloway', "Past the cloud. It was clear that night. I've been back twice and come out where I went in."),
    say('rook_calloway', "He made me swear. Next morning I was off the rolls, and nobody takes a crook's word."),
    say('barnaby', 'You never told a soul.'),
    say('rook_calloway', 'I put it on the table today, and you won it. I bluff, Barnaby. I do not cheat.'),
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
  S5: {
    broadhead: say('sgt_bruiser', 'He was working. And I wrote him a eulogy.'),
    swift: say('pippa_spark', 'Rook knew? Rook?'),
    moth: say('dr_mottle', 'It is hard to be believed. I sympathise.'),
  },
};

const played = (meta: MetaSaveState, beat: string): boolean => meta.playedBeats.includes(beat);

function pickDueScene(meta: MetaSaveState): PostScene | null {
  if (!played(meta, 'S1')) {
    if (meta.totalRuns === 0) return null;
    return meta.totalRuns === 1 && meta.totalWins === 1 ? S1_S2 : S1;
  }
  if (!played(meta, 'S2')) {
    if (meta.totalWins === 0) return null;
    const hadEarlyPages = ['P09', 'C1'].some((id) => meta.restoredPages.includes(id));
    return hadEarlyPages ? S2_AFTER_EARLY_PAGES : S2;
  }
  if (!played(meta, 'S3')) return hasBeaten(meta, 'boss_arachne') ? S3 : null;
  if (!played(meta, 'S5')) return hasBeaten(meta, 'boss_rook') ? S5 : null;
  return null;
}

/** The scene waiting on the desk for this landing, if any. */
export function getDueScene(meta: MetaSaveState): PostScene | null {
  if (!meta.lastLanding || meta.lastLanding.scenePlayed) return null;
  const scene = pickDueScene(meta);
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

// ==================== PILOTS JOINING ====================

function bruiserJoins(meta: MetaSaveState): PostScene {
  const knowsHeIsAlive = played(meta, 'S5');
  return {
    id: 'join_broadhead',
    title: 'Escort Papers',
    beats: ['join_broadhead'],
    lines: [
      say('sgt_bruiser', 'I flew escort the night he went. Turned round to check the flank. When I turned back, clear sky.'),
      say('odile_fairweather', 'You were looking for a wreck, Sergeant.'),
      say('sgt_bruiser', knowsHeIsAlive ? 'Seems I was looking for the wrong thing.' : 'Still am.'),
    ],
  };
}

const PIPPA_JOINS: PostScene = {
  id: 'join_swift',
  title: 'Express Delivery',
  beats: ['join_swift'],
  lines: [
    say('pippa_spark', "I had that compass open once, when I was nine. It ticks! There's a spring in it as big as my paw. Nobody would listen, because I was nine."),
  ],
};

const MOTTLE_JOINS: PostScene = {
  id: 'join_moth',
  title: 'Bad Chemistry',
  beats: ['join_moth'],
  lines: [
    say('dr_mottle', 'I assayed brass for the Baroness. One sample hummed when I warmed it. I resigned by post that evening, and did not say why. I have felt rather small about that.'),
  ],
};

function getJoinScene(planeId: StarterPlaneId, meta: MetaSaveState): PostScene | null {
  if (planeId === 'broadhead') return bruiserJoins(meta);
  if (planeId === 'swift') return PIPPA_JOINS;
  if (planeId === 'moth') return MOTTLE_JOINS;
  return null;
}

/** Plays straight away when a page that brings a pilot is restored. */
export function getPageScene(pageId: string, meta: MetaSaveState): PostScene | null {
  const pilot = getChartPage(pageId)?.pilot;
  return pilot ? getJoinScene(pilot, meta) : null;
}

/** Plays the first time a flight log is cleared. */
export function getFlightScene(id: FlightLogId): PostScene {
  const log = FLIGHT_LOGS[id];
  return { id: `log_${id}`, title: log.title, beats: [`log_${id}`], lines: log.cleared };
}

/** Everything seen so far, in the order it was seen. */
export function getLogbook(meta: MetaSaveState): PostScene[] {
  const scenes: PostScene[] = [];
  for (const beat of meta.playedBeats) {
    if (meta.firstRunWon && (beat === 'S1' || beat === 'S2')) {
      if (beat === 'S1') scenes.push(S1_S2);
      continue;
    }
    const flight = beat.startsWith('log_') ? getFlightLog(beat.slice('log_'.length)) : undefined;
    const scene =
      flight ? getFlightScene(flight.id)
      : beat === 'S1' ? S1
      : beat === 'S2' ? S2
      : beat === 'S3' ? S3
      : beat === 'S5' ? S5
      : beat.startsWith('join_') ? getJoinScene(beat.slice('join_'.length) as StarterPlaneId, meta)
      : null;
    if (scene) scenes.push(scene);
  }
  return scenes;
}
