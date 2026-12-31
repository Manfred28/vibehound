/** Odile's one line on each landing (docs/plans/long-term/STORY.md, sections 5 and 11). */
import { hasBeaten } from '../meta/chartPages';
import type { AscensionLevel, BossKindId, MetaSaveState, RunEndOutcome, StarterPlaneId } from '../types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const REMINDER_BY_BEAT: readonly [beat: string, line: string][] = [
  ['S11', 'There you are. He is home. He has been at my biscuits.'],
  ['S9', 'There you are. Buster winds the machine, and you have the key. We were going to get him.'],
  ['S8', 'There you are. There is a storm asleep under the Maw, and Nyx is on our side of it now.'],
  ['S7', 'There you are. The relics are one machine, and we have been shaking it to bits.'],
  ['S6', 'There you are. He is alive, dear. We had got as far as that.'],
  ['S5', 'There you are. He is alive, dear. We had got as far as that.'],
  ['S4', 'There you are. Strings, a bell, bellows. Somebody built an instrument.'],
  ['S3', 'There you are. Buster was carrying things down, and we did not know what for.'],
  ['S2b', 'There you are. Vulcan sent us an old order your uncle wrote. We were finding out what it was for.'],
  ['S2', 'There you are. Nyx says he had a reason for not coming home. We were looking for it.'],
  ['S1', "There you are. Buster's chart was torn up, and you were going to find me the pieces."],
];

const LINES = {
  lostEarly: ['Tow crew says hello. They have started a tab.', 'Short trip. The kettle had not boiled.'],
  lostAtBoss: ['You had them worried. I heard it on the wire.', 'Close. I put your cup out early, like a fool.'],
  lostHeartbreak: [
    "So very close, dear. Have a biscuit before you kick something.",
  ],
  lostToNewcomer: ['New one, was it? Tell me what you saw and I will draw it up.'],
  lostLate: ['You got further than the post usually does. Sit.', 'That is a long way to be towed home from.'],
  threeLosses: ['Sit a minute. The sky will keep. That is rather the point of it.'],
  won: ['Down in one piece. I shall have to find something else to fret about.'],
  wonBarely: ['There is more hole than plane here, dear.'],
  flawlessBoss: ['Not one scratch from that boss. Buster would have been proud.'],
  baronCracked: ['The Gilded Baron wired a complaint about his display case. I filed it under the kettle.'],
  firstAltitude: ['Thinner air up there, and uglier clouds. You came back steady.'],
  quit: ['Back early. The tea is still hot, at least.'],
} as const;

const PILOT_LANDING_LINES: Partial<Record<StarterPlaneId, readonly string[]>> = {
  broadhead: [
    'My cups fall off the shelf every time you land, Sergeant.',
    'Park that beast at the far end, Sergeant. The kettle is on.',
  ],
  swift: [
    'You are still sparking, Pippa. Do not touch the teapot.',
    'You were gone five minutes, child. Take a breath.',
  ],
  moth: [
    'Leave the green bottles outside, Doctor. My desk is still fizzing.',
    'You did not spill a drop today, Doctor. Biscuit?',
  ],
  dachshund: [
    'You said four minutes past, Tilda, and four minutes past it is.',
    'Whatever is ticking in your pocket, dear, please put it on the porch.',
  ],
};

/** A beaten boss whose scene has to wait for an earlier one. */
const WAITING: readonly { boss: BossKindId; needs: string; scene: string; line: string }[] = [
  {
    boss: 'boss_rook',
    needs: 'S3',
    scene: 'S5',
    line: 'Mr Calloway is at the door. He says see the weaver first, and he will not say why.',
  },
  {
    boss: 'boss_purrdition',
    needs: 'S3',
    scene: 'S4',
    line: 'His Majesty has sent a playbill. It makes no sense to me yet. Try the weaver.',
  },
  {
    boss: 'boss_vault_king',
    needs: 'S3',
    scene: 'S6',
    line: "The Treasury has sent a bill in Buster's name. I am sitting on it until I know more.",
  },
  {
    boss: 'boss_maw_leviathan',
    needs: 'S7',
    scene: 'S8',
    line: 'Something moved under her. I want the rest of this chart before I say what I think.',
  },
  {
    boss: 'boss_solarius_light',
    needs: 'S8',
    scene: 'S9',
    line: 'He sang something down the wire. I have written it out. Not yet, dear.',
  },
];

/** What Nyx would say at each point of the story, for players who have not met her since. */
const NYX_WIRES: readonly [beat: string, line: string][] = [
  ['S11', 'A wire from Nyx, dear. "Fridays are mine. Tell him to leave the crank warm."'],
  ['S9', 'A wire from Nyx, for Barnaby. "I didn\'t hit you on purpose in that race. I saw your compass tick."'],
  ['S8', 'A wire from Nyx, dear. "My ship won\'t listen to me. Come and break it, and don\'t be gentle."'],
  ['S7', 'A wire from Nyx, dear. "I\'m getting him out. Stand in front of that if you like."'],
  ['S3', 'A wire from Nyx, for Barnaby. "Always down. Leave that compass with me and go home."'],
  ['S2', 'A wire from Nyx. "Ask the postmistress why she never sent a search party." Drink your tea, dear.'],
];
const NYX_WIRE_AFTER_RUNS = 3;

const getNyxStage = (meta: MetaSaveState) => NYX_WIRES.find(([beat]) => meta.playedBeats.includes(beat));

/** `prev` is the save from before the landing: a scene seen at the desk counts from the next run. */
export function countNyxWait(prev: MetaSaveState, metNyx: boolean): MetaSaveState['nyxWait'] {
  const stage = getNyxStage(prev)?.[0];
  if (!stage) return null;
  if (metNyx) return { stage, runs: null };
  const runs = prev.nyxWait?.stage === stage ? prev.nyxWait.runs : 0;
  return { stage, runs: runs === null ? null : runs + 1 };
}

export function getNyxWire(meta: MetaSaveState): string | null {
  const stage = getNyxStage(meta);
  const wait = meta.nyxWait;
  if (!stage || wait?.stage !== stage[0]) return null;
  return (wait.runs ?? 0) >= NYX_WIRE_AFTER_RUNS ? stage[1] : null;
}

export const ODILE_WAKES_BOSS = 'You are sure? Then eat something first.';
export const ODILE_SOLD_STRENGTH = 'I had the crew look at your plane. Do not thank me, thank them.';

export interface LandingFacts {
  outcome: RunEndOutcome;
  act: 1 | 2 | 3;
  hullShare: number;
  lostTo: BossKindId | null;
  lostToNewcomer: boolean;
  beatenThisRun: readonly BossKindId[];
  now: number;
  planeId?: StarterPlaneId;
  ascension?: AscensionLevel;
  bossLowestHpPct?: number;
  flawlessBossKind?: BossKindId | null;
  baronCracked?: boolean;
  firstAltitudeLanding?: boolean;
}

/** The most specific line that fits. `meta` already counts the run that just ended. */
export function pickOdileLine(
  meta: MetaSaveState,
  previousLandingAt: number,
  facts: LandingFacts
): string {
  if (previousLandingAt > 0 && facts.now - previousLandingAt >= WEEK_MS) {
    const reminder = REMINDER_BY_BEAT.find(([beat]) => meta.playedBeats.includes(beat));
    if (reminder) return reminder[1];
  }
  // Rotating by run count means a line only comes back once the others have been used.
  const from = (lines: readonly string[]): string => lines[meta.totalRuns % lines.length];
  const waiting = WAITING.find(
    ({ boss, needs, scene }) =>
      facts.beatenThisRun.includes(boss) &&
      !meta.playedBeats.includes(needs) &&
      !meta.playedBeats.includes(scene) &&
      !(needs === 'S3' && hasBeaten(meta, 'boss_arachne'))
  );
  if (waiting) return waiting.line;
  const nyxWire = getNyxWire(meta);
  if (nyxWire) return nyxWire;
  if (facts.outcome === 'quit') return from(LINES.quit);
  if (facts.baronCracked) return from(LINES.baronCracked);
  if (facts.firstAltitudeLanding && (facts.ascension ?? 0) >= 1) return from(LINES.firstAltitude);
  if (facts.outcome === 'won') {
    if (facts.flawlessBossKind) return from(LINES.flawlessBoss);
    if (facts.hullShare < 0.15) return from(LINES.wonBarely);
    const pilotPool = facts.planeId ? PILOT_LANDING_LINES[facts.planeId] : undefined;
    if (pilotPool && meta.totalRuns % 2 === 1) return from(pilotPool);
    return from(LINES.won);
  }
  if (meta.lossStreak > 0 && meta.lossStreak % 3 === 0) return from(LINES.threeLosses);
  if (facts.lostToNewcomer) return from(LINES.lostToNewcomer);
  if (
    facts.lostTo &&
    facts.bossLowestHpPct !== undefined &&
    facts.bossLowestHpPct > 0 &&
    facts.bossLowestHpPct <= 0.15
  ) {
    return from(LINES.lostHeartbreak);
  }
  if (facts.lostTo) return from(LINES.lostAtBoss);
  if (facts.flawlessBossKind) return from(LINES.flawlessBoss);
  const pilotPool = facts.planeId ? PILOT_LANDING_LINES[facts.planeId] : undefined;
  if (pilotPool && meta.totalRuns % 2 === 1) return from(pilotPool);
  return from(facts.act === 1 ? LINES.lostEarly : LINES.lostLate);
}
