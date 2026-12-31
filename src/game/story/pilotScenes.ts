/** How each pilot joins, and what they come to terms with (STORY.md, section 8). */
import { isRestored } from '../meta/chartPages';
import type { MetaSaveState, StarterPlaneId } from '../types';
import { played, type PostScene, say, type SceneLine } from './sceneTypes';

function getBruiserJoinLines(meta: MetaSaveState): SceneLine[] {
  if (played(meta, 'S11')) {
    return [say('sgt_bruiser', "I hear he's home. I'd like to report late, ma'am.")];
  }
  const knowsHeIsAlive = played(meta, 'S5') || played(meta, 'S6');
  return [
    say('sgt_bruiser', 'I flew escort the night he went. Turned round to check the flank. When I turned back, clear sky.'),
    say('odile_fairweather', 'You were looking for a wreck, Sergeant.'),
    say('sgt_bruiser', knowsHeIsAlive ? 'Seems I was looking for the wrong thing.' : 'Still am.'),
  ];
}

const getPippaJoinLines = (meta: MetaSaveState): SceneLine[] => [
  say(
    'pippa_spark',
    played(meta, 'S9')
      ? "I told them it had a spring in it. I'd like that written down somewhere."
      : "I had that compass open once, when I was nine. It ticks! There's a spring in it as big as my paw. Nobody would listen, because I was nine."
  ),
];

const MOTTLE_JOIN_LINES: readonly SceneLine[] = [
  say('dr_mottle', 'I tested metals for the Baroness. One piece hummed when I warmed it. I resigned by post that evening, and did not say why. I have felt rather small about that.'),
];

/** She packed the spring for the order in S6, and does not know whose it is until then. */
function getTildaJoinLines(meta: MetaSaveState): SceneLine[] {
  if (played(meta, 'S11')) {
    return [
      say('tilda_tock', 'I made the big spring you put in down there. I should like to hear it run, if nobody minds.'),
      say('odile_fairweather', 'Hang your coat up, dear.'),
    ];
  }
  if (played(meta, 'S6')) {
    return [
      say('tilda_tock', 'The Treasury has a mainspring in its vault. I made it. Nobody ever told me it had not arrived.'),
      say('odile_fairweather', 'They did not tell us either, dear.'),
      say('tilda_tock', 'Then I shall stay until it is delivered. I do not leave a job half done.'),
    ];
  }
  return [
    say('tilda_tock', 'Somebody once ordered a mainspring from me as long as this street. No name on the form. Paid in stamps.'),
    say('odile_fairweather', 'Did they say what it was for?'),
    say('tilda_tock', 'No. There is no clock that big. I have been listening for one ever since.'),
  ];
}

export function getJoinScene(planeId: StarterPlaneId, meta: MetaSaveState): PostScene | null {
  const beats = [`join_${planeId}`];
  const id = beats[0];
  if (planeId === 'broadhead') return { id, title: 'Escort Papers', beats, lines: getBruiserJoinLines(meta) };
  if (planeId === 'swift') return { id, title: 'It Ticks', beats, lines: getPippaJoinLines(meta) };
  if (planeId === 'moth') return { id, title: 'One Piece Hummed', beats, lines: MOTTLE_JOIN_LINES };
  if (planeId === 'dachshund') return { id, title: 'A Very Big Spring', beats, lines: getTildaJoinLines(meta) };
  return null;
}

/** Pippa starts it when Live Wire is restored before anyone knows what the compass is. */
export const NOTEBOOK: PostScene = {
  id: 'pippa_notebook',
  title: 'A Notebook',
  beats: ['pippa_notebook'],
  lines: [
    say('pippa_spark', "I'm starting a notebook. Every tick, with the time. Somebody ought to."),
  ],
};

interface PilotArc extends PostScene {
  pilot: StarterPlaneId;
  isDue: (meta: MetaSaveState) => boolean;
}

/** The first win with this pilot, or their fifth landing. */
const hasSettledIn = (pilot: StarterPlaneId) => (meta: MetaSaveState) =>
  meta.lastLanding?.outcome === 'won' || (meta.landingsByPlane[pilot] ?? 0) >= 5;

const arc = (
  id: string,
  pilot: StarterPlaneId,
  title: string,
  isDue: PilotArc['isDue'],
  lines: readonly SceneLine[]
): PilotArc => ({ id, pilot, title, beats: [id], isDue, lines });

const PILOT_ARCS: readonly PilotArc[] = [
  arc('bruiser_flank', 'broadhead', 'Rude to Mirrors', (m) => played(m, 'S7') && !played(m, 'S11'), [
    say('sgt_bruiser', 'He sent me to check that flank on purpose.'),
    say('odile_fairweather', 'He did.'),
    say('sgt_bruiser', "Twelve years I've been rude to mirrors over that."),
  ]),
  arc('bruiser_home', 'broadhead', 'Flank Clear', (m) => played(m, 'S11'), [
    say('buster_hound', 'Flank clear, Sergeant?'),
    say('sgt_bruiser', "Clear, sir. Don't do it again."),
  ]),
  arc('pippa_adequate', 'swift', 'Adequate', hasSettledIn('swift'), [
    say('pippa_spark', "Odile timed my first solo out of Buster's handbook. She wrote 'adequate'. I have been thinking about it for three years."),
  ]),
  arc(
    'pippa_ticks',
    'swift',
    'Getting Something Back',
    (m) => played(m, 'S7') && !played(m, 'S11') && isRestored(m, 'P17'),
    [
      say('pippa_spark', "I've been keeping a notebook. It ticks faster every time one of us goes down. Every single time. Like it's getting something back."),
    ]
  ),
  arc('pippa_crank', 'swift', 'Tuesdays, Then', (m) => played(m, 'S11'), [
    say('pippa_spark', 'I could motorise that crank in an afternoon.'),
    say('buster_hound', 'It likes to be wound by somebody.'),
    say('pippa_spark', 'Oh. Tuesdays, then.'),
  ]),
  arc('mottle_assay', 'moth', 'One Part Something', hasSettledIn('moth'), [
    say('dr_mottle', 'One part copper, one part tin, and one part something that would prefer to be left alone.'),
  ]),
  arc('mottle_four', 'moth', 'Four Pieces', (m) => played(m, 'S7') && !played(m, 'S11'), [
    say('dr_mottle', 'The four pieces I dissolved. I would like to be told that they were not important.'),
    say('odile_fairweather', 'I would like to tell you that.'),
  ]),
  arc('mottle_replacements', 'moth', 'A Shade Warm', (m) => played(m, 'S11'), [
    say('dr_mottle', 'I have made four replacements. They are not quite right.'),
    say('solarius', 'They are a shade warm. Leave them.', 'By wire'),
  ]),
  arc('tilda_wait', 'dachshund', 'Four Minutes Past', hasSettledIn('dachshund'), [
    say('tilda_tock', 'Everybody up there is in such a rush. I put a thing down, I wait, and they fly into it.'),
    say('odile_fairweather', 'You would have liked Buster. He was never on time in his life.'),
    say('tilda_tock', 'I would have fixed that.'),
  ]),
  arc('tilda_beat', 'dachshund', 'Not a Clock', (m) => played(m, 'S7') && !played(m, 'S11'), [
    say('tilda_tock', 'I listened to the hum all night with a stopwatch. It slows down a little every hour.'),
    say('barnaby', 'Slows down until what?'),
    say('tilda_tock', 'That is what I do not like about it.'),
  ]),
  arc('tilda_spring', 'dachshund', 'Four Seconds Slow', (m) => played(m, 'S11'), [
    say('tilda_tock', 'I went down and listened to my spring. It loses four seconds a day.'),
    say('buster_hound', 'I never noticed.'),
    say('tilda_tock', 'No. I left it. It sounds happier that way.'),
  ]),
];

/** The next step of the arc of the pilot who just landed. */
export function getDueArc(meta: MetaSaveState): PostScene | null {
  const pilot = meta.lastLanding?.planeId;
  return PILOT_ARCS.find((a) => a.pilot === pilot && !played(meta, a.id) && a.isDue(meta)) ?? null;
}

export const getArcScene = (id: string): PostScene | null =>
  id === NOTEBOOK.id ? NOTEBOOK : (PILOT_ARCS.find((a) => a.id === id) ?? null);
