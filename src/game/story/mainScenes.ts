/**
 * The main story from S4 to the ending (docs/plans/long-term/STORY.md, section 6).
 * Each scene is worked out from the save as it was when the scene played, so late versions
 * stay the same when they are read again in the logbook.
 */
import { hasBeaten, isPilotUnlocked } from '../meta/chartPages';
import type { MetaSaveState } from '../types';
import { letterLine } from './letters';
import { narrate, played, type PostScene, say, type SceneLine, type StoryCredits } from './sceneTypes';

type Scene = (meta: MetaSaveState) => PostScene;

const WIRE = 'From the wire log';
const RADIO = 'On the radio';

const S4: Scene = () => ({
  id: 'S4',
  title: 'A Large Audience',
  beats: ['S4'],
  lines: [
    say('purrdition', 'The crown was a bell before I had it cut down. It never once rang true after.', 'A playbill, scrawled on the back'),
    say('odile_fairweather', 'A bell from him. Strings from her. Bellows, if you count Ignis.'),
    say('barnaby', 'Who builds an instrument out of things that size?'),
    say('odile_fairweather', 'Somebody with a large audience, dear.'),
  ],
});

function getS5Lines(meta: MetaSaveState): SceneLine[] {
  if (played(meta, 'S11')) {
    return [
      say('buster_hound', 'Calloway. You kept your mouth shut.'),
      say('rook_calloway', "Twelve years. It's the longest hand I ever sat on."),
    ];
  }
  if (played(meta, 'S7')) {
    return [
      say('rook_calloway', "I hear you know he's alive. I've known for twelve years. I'd have liked to be the one to say it."),
      say('barnaby', 'You never told a soul.'),
      say('rook_calloway', 'I bluff, Barnaby. I do not cheat.'),
    ];
  }
  return [
    say('rook_calloway', 'You want to know why he struck me off? I followed him down. Saw him, clear as brass. Sleeves rolled up. Working.'),
    say('barnaby', played(meta, 'S6') ? "So it's true." : 'Alive.'),
    say('barnaby', 'Where?'),
    say('rook_calloway', "Past the cloud. It was clear that night. I've been back twice and come out where I went in."),
    say('rook_calloway', "He made me swear. Next morning I was off the rolls, and nobody takes a crook's word."),
    say('barnaby', 'You never told a soul.'),
    say('rook_calloway', 'I put it on the table today, and you won it. I bluff, Barnaby. I do not cheat.'),
  ];
}

const S5: Scene = (meta) => ({
  id: 'S5',
  title: 'An Honest Bluff',
  beats: ['S5'],
  lines: getS5Lines(meta),
});

const STATEMENT = say(
  'vault_king',
  'Item: gear teeth, four hundred. Item: one mainspring. Seized against arrears. Customer: B. Hound.',
  'A statement of account'
);

function getS6Lines(meta: MetaSaveState): SceneLine[] {
  if (played(meta, 'S11')) {
    return [
      say('vault_king', 'Account closed.', 'A statement of account'),
      say('buster_hound', "He's sent me a receipt. I might frame it."),
    ];
  }
  if (played(meta, 'S7')) {
    return [
      STATEMENT,
      say('odile_fairweather', "Teeth and a mainspring. That's what he has been waiting on."),
      say('barnaby', "And they've had it in a vault since spring."),
    ];
  }
  return [
    STATEMENT,
    say('odile_fairweather', 'Look at the date on it.'),
    say('barnaby', "That's this spring."),
    say('odile_fairweather', "Then he is alive, and he is waiting on a parcel. I'll start on the forms."),
  ];
}

const S6: Scene = (meta) => ({ id: 'S6', title: 'Overdue', beats: ['S6'], lines: getS6Lines(meta) });

/** Letter 1 names Rook, so it waits for his story when that has not been told. */
const S7: Scene = (meta) => {
  const letter = played(meta, 'S5') ? 'letter_1' : 'letter_2';
  return {
    id: 'S7',
    title: 'The Hum',
    beats: ['S7', letter],
    lines: [
      narrate(
        'The compass is lying on the chart. For the first time, everyone in the room hears it hum.',
        undefined,
        'compass_hum'
      ),
      say('barnaby', 'Every relic I find is gone by the time I land. I thought I was losing them.'),
      say('odile_fairweather', 'And now?'),
      say('barnaby', "They're going back. They fit together, all of them. Whatever Nyx has been digging up, it's one machine."),
      say('odile_fairweather', 'And every time you shake a piece out of it, dear, it goes back a little looser.'),
      say('barnaby', "So the new ones up there, the ones that keep turning up. That's us. We woke them."),
      say('barnaby', 'You knew he was alive.'),
      say('odile_fairweather', "I did. I get an envelope, once a year. Nothing in it. This year it didn't come."),
      say('barnaby', 'Where is he?'),
      say('odile_fairweather', 'Down. That is all he ever told me. I gave you the dusk run and I watched your heading, and I did not say a word.'),
      say('barnaby', 'And the Baron? Somebody pays him to keep us looking up.'),
      say('odile_fairweather', 'The stamps alone were ruinous.'),
      say('odile_fairweather', "Twelve years I kept that promise. I'm tired of being good at it."),
      narrate('She goes down to the cellar and comes back with a box.', 'cellar_letters', 'paper_rustle'),
      say('odile_fairweather', 'And these. Postage due, every one. I could tell you I was waiting for him to pay it.'),
      say('barnaby', 'You never opened them.'),
      say('odile_fairweather', "I opened the first. After that I knew if I read another, I'd go and get him."),
      letterLine(letter),
    ],
  };
};

const S8: Scene = (meta) => ({
  id: 'S8',
  title: 'Nyx at the Door',
  beats: ['S8'],
  lines: [
    say('charybdis', 'Hush. You will wake it.', WIRE),
    narrate('Nyx is standing in the doorway with her goggles still on.'),
    say('nyx_void', 'That noise on the wire. Tell me that was her.', undefined, 'alert'),
    say('barnaby', 'It came from under her.'),
    say('nyx_void', "There's a storm down there. The old one, from the stories. They told us the music kept it asleep, and I thought that was a thing you say to get somebody to stay.", undefined, 'alert'),
    say('barnaby', "And you've been taking the music apart."),
    say('nyx_void', "Four years I've been breaking a cage open. I never asked what else was in it.", undefined, 'fierce'),
    say('barnaby', 'Then help me put it back.'),
    say('odile_fairweather', "There's a letter here for you, dear. It has been trying for some time."),
    ...(played(meta, 'log_C1')
      ? []
      : [say('barnaby', "There's one for her?"), say('odile_fairweather', 'There are eleven.')]),
    say('nyx_void', 'I know the hand. Not yet.'),
    say('nyx_void', "My hold is full of crates. The ship is stuffed with it, and it stopped answering to me an hour ago. You'll have to come through it, Barnaby. Don't be gentle.", undefined, 'fierce'),
  ],
});

const S9: Scene = () => ({
  id: 'S9',
  title: 'A Square Hole',
  beats: ['S9'],
  lines: [
    say('solarius', 'The Keeper is flat by a quarter tone, hound. He has been since the winter. I ought to have said.', WIRE),
    say('barnaby', 'Keeper. Whose keeper?'),
    say('nyx_void', 'Give me the compass. Now turn it over.', undefined, 'alert'),
    narrate('The back plate has a square hole in it, worn smooth.', 'square_hole', 'compass_hum'),
    say('barnaby', 'It winds something.'),
    say('nyx_void', 'Every three hours. By hand. For life. They asked me first, and I said no.', undefined, 'fierce'),
    say('barnaby', 'And if nobody winds it?'),
    say('nyx_void', 'You heard it roll over.', undefined, 'alert'),
    say('barnaby', "You've known where he was for four years. You never went and got him?"),
    say('nyx_void', "I tried. The cloud turns you round. I came out where I went in, every time. That thing in your paw is the only way through, and I'd have had to ask you for it.", undefined, 'fierce'),
    say('barnaby', 'Odile. You knew this too.'),
    say('odile_fairweather', "I knew there was a crank. He left it on a porch in the rain and never said what it was for. Does that sound like a dog who'd made up his mind?"),
  ],
});

const S10: Scene = (meta) => ({
  id: 'S10',
  title: 'The Third Step',
  beats: ['S10'],
  lines: [
    narrate('Twelve years later, the same cloud. Two planes this time.'),
    say('nyx_void', 'This is where it turns me round.'),
    say('barnaby', 'Stay on my wing.'),
    narrate(
      'The cloud opens. A small lit platform. An old terrier with one paw on a crank. Nyx hangs back at the edge of the light.',
      'platform'
    ),
    say('buster_hound', 'You checked the oil before you took off?'),
    say('barnaby', 'Twice. I was angry. It gave me something to do.'),
    say('buster_hound', 'Good pup. Mind the third step, it sings sharp.'),
    say('barnaby', 'Twelve years, Buster.'),
    say('buster_hound', 'I wrote.'),
    say(
      'barnaby',
      played(meta, 'letter_3')
        ? "I know. They're on the wall. You told us about the toast."
        : "I know. They're on the wall. You kept ordering teeth."
    ),
    say('buster_hound', 'Was there anything in there about being sorry?'),
    say('barnaby', 'No.'),
    say('buster_hound', 'No. I kept running out of page.'),
  ],
});

function getRoster(meta: MetaSaveState): string {
  const names = [
    isPilotUnlocked(meta, 'broadhead') ? 'Bruiser, Mondays.' : '',
    isPilotUnlocked(meta, 'swift') ? 'Pippa, Tuesdays, and do not race it.' : '',
    isPilotUnlocked(meta, 'moth') ? 'Doctor, Wednesdays.' : '',
    isPilotUnlocked(meta, 'dachshund') ? 'Miss Tock, first of the month, with the oil can.' : '',
    "Mr Calloway, if he'd care for his number back, Thursdays.",
  ];
  return ['For one of you. Now. Lullaby route. Daily service.', ...names.filter(Boolean)].join(' ');
}

/** The same days Odile reads out in the last scene. */
function getCredits(meta: MetaSaveState): StoryCredits {
  const watch: StoryCredits['watch'] = [
    ...(isPilotUnlocked(meta, 'broadhead') ? [{ speaker: 'sgt_bruiser', shift: 'Mondays' } as const] : []),
    ...(isPilotUnlocked(meta, 'swift') ? [{ speaker: 'pippa_spark', shift: 'Tuesdays, no racing' } as const] : []),
    ...(isPilotUnlocked(meta, 'moth') ? [{ speaker: 'dr_mottle', shift: 'Wednesdays' } as const] : []),
    { speaker: 'rook_calloway', shift: 'Thursdays' },
    { speaker: 'nyx_void', shift: 'Fridays' },
    { speaker: 'barnaby', shift: 'Weekends' },
    ...(isPilotUnlocked(meta, 'dachshund')
      ? [{ speaker: 'tilda_tock', shift: 'First of the month' } as const]
      : []),
    { speaker: 'odile_fairweather', shift: 'At the desk' },
    { speaker: 'buster_hound', shift: 'On leave, twelve years' },
  ];
  return { watch, runs: meta.totalRuns, bosses: meta.totalBossesDefeated };
}

const S11: Scene = (meta) => {
  const rookVia = hasBeaten(meta, 'boss_rook') ? undefined : 'By wire, signed R.C.';
  const parts = isPilotUnlocked(meta, 'broadhead')
    ? 'The Sergeant has them aboard.'
    : 'The barge has them aboard.';
  return {
    id: 'S11',
    title: 'Daily Service',
    beats: ['S11'],
    credits: getCredits(meta),
    lines: [
      { ...say('buster_hound', "One of you takes the crank or nobody does. That's how it was put to me."), picture: 'platform' },
      say('nyx_void', 'I said no. You let me think you had too.'),
      say('buster_hound', 'I wrote. Eleven times.'),
      say('nyx_void', 'I moved house.'),
      narrate('Barnaby puts a sealed envelope in her paw.', undefined, 'paper_rustle'),
      say('barnaby', "This one's yours."),
      say('nyx_void', '"I took the job. Do not come." Well, of course it says that. Impossible dog.'),
      narrate('Barnaby turns the compass over, fits it to the crank, and puts his paw on it. It fits.', undefined, 'compass_hum'),
      say('nyx_void', "Don't you dare.", undefined, 'fierce'),
      say('buster_hound', "She's right, pup. I left you that so you could say no."),
      say('barnaby', 'Who said it had to be one of us?'),
      say('buster_hound', 'The last fellow.'),
      say('barnaby', 'Was he Post?'),
      say(
        'odile_fairweather',
        hasBeaten(meta, 'boss_vault_king')
          ? `I have settled your account with the Treasury, Buster. One mainspring, four hundred teeth. ${parts}`
          : `The Treasury had your parts, Buster. I have settled the account. ${parts}`,
        RADIO
      ),
      say('buster_hound', "A new spring's good for a day. That's still every day, Odile."),
      say('odile_fairweather', getRoster(meta), RADIO),
      say('rook_calloway', 'Deal me in.', rookVia),
      ...(played(meta, 'log_C7')
        ? []
        : [say('rook_calloway', "Being struck off was my idea, by the way. I'd like that noted now it's no use to anybody.", rookVia)]),
      say('nyx_void', 'Fridays. I know the way.'),
      say('barnaby', 'Weekends are mine.'),
      say('odile_fairweather', 'Buster Hound. You have twelve years of leave owing. Come home.', RADIO),
      narrate('A kitchen on Elm Street. A blank envelope on the table. Buster picks up a pen.', 'kitchen'),
    ],
  };
};

export const MAIN_SCENES = { S4, S5, S6, S7, S8, S9, S10, S11 } as const;
export type MainBeat = keyof typeof MAIN_SCENES;
export const isMainBeat = (beat: string): beat is MainBeat => beat in MAIN_SCENES;
