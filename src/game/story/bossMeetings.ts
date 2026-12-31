/**
 * Complete 45 Pilot × Boss first meetings (4 lines) & first defeats (2–3 lines),
 * 4-tier boss rematch escalation (Grudge → Respect → Lullaby-Aware → The Watch),
 * and one-time world radio calls (first Sky Event, first Altitude 1+ climb).
 *
 * Canon guardrails:
 * - Nothing proves Buster is alive *today* before S5/S6 (Vault King's Barnaby
 *   first meeting is held until S3, and sets up S6).
 * - Nobody uses the words "Keeper", "key", or "winding" before S9.
 */

import type { ActBossKind, RadioLine, RadioSpeakerId, RadioTransmission } from '../radioChatter';
import type { BossKindId, StarterPlaneId } from '../types';

export interface BossMeetingScript {
  intro: readonly RadioLine[];
  defeat: readonly RadioLine[];
}

export const BOSS_SPEAKER_ID: Record<ActBossKind, RadioSpeakerId> = {
  boss_zeppelin: 'baron_whiskers',
  boss_arachne: 'arachne',
  boss_rook: 'rook_calloway',
  boss_ignis: 'ignis',
  boss_purrdition: 'purrdition',
  boss_vault_king: 'vault_king',
  boss_nyx_void: 'nyx_void',
  boss_maw_leviathan: 'charybdis',
  boss_solarius_light: 'solarius',
};

const PILOT_SPEAKER_ID: Record<StarterPlaneId, RadioSpeakerId> = {
  terrier: 'barnaby',
  broadhead: 'sgt_bruiser',
  swift: 'pippa_spark',
  moth: 'dr_mottle',
  dachshund: 'tilda_tock',
};

const l = (speaker: RadioSpeakerId, text: string, mood?: RadioLine['mood']): RadioLine =>
  mood ? { speaker, text, mood } : { speaker, text };

/**
 * All 45 bespoke Pilot × Boss first meetings (4 lines each) and first defeats (2–3 lines each).
 */
export const PILOT_BOSS_MEETINGS: Record<ActBossKind, Record<StarterPlaneId, BossMeetingScript>> = {
  boss_zeppelin: {
    terrier: {
      intro: [
        l('baron_whiskers', 'Halt, terrier! You owe three seasons of tolls on that flying rattletrap!', 'smug'),
        l('barnaby', 'My uncle paid your toll twenty years ago, Baron. Check your books.', 'fierce'),
        l('baron_whiskers', 'Buster Hound left an unpaid tab and a scratch on my airship! You shall pay for both!', 'fierce'),
        l('barnaby', "Only thing I'm settling today is that gasbag. Move it!", 'fierce'),
      ],
      defeat: [
        l('baron_whiskers', 'My flag! My lovely curtains! You fly just as recklessly as your uncle did!', 'alert'),
        l('barnaby', "Call it a receipt, Baron. I'm heading lower.", 'proud'),
      ],
    },
    broadhead: {
      intro: [
        l('baron_whiskers', 'Good heavens, a flying tank! Who let you deliver the mail?', 'alert'),
        l('sgt_bruiser', 'Winghound Post, sir. Lots of iron, no patience.', 'neutral'),
        l('baron_whiskers', "Barbaric! A gentleman settles things with a salute, not a battering ram!", 'fierce'),
        l('sgt_bruiser', 'Then hold on to something, Baron. Here comes my salute.', 'fierce'),
      ],
      defeat: [
        l('baron_whiskers', 'My beautiful nose! Full of holes, like a cheese! I shall write to somebody important!', 'alert'),
        l('sgt_bruiser', "Tell 'em Sgt. Bruiser sends his regards. Big balloon, big hole.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('baron_whiskers', 'Hold still, you crackling little menace! I cannot even read your number!', 'alert'),
        l('pippa_spark', "You charge people for air, Baron? Catch me first and I'll pay double!", 'smug'),
        l('baron_whiskers', 'The cheek of it! Gunners, box her in before she sets us on fire!', 'fierce'),
        l('pippa_spark', 'Ooh, a big bag of gas, and me full of sparks! Stand back, everybody!', 'proud'),
      ],
      defeat: [
        l('baron_whiskers', 'My moustache! It has gone all curly! Out of my sky, you little lightning bolt!', 'alert'),
        l('pippa_spark', "All that gas and not one spark. Well, there's one now!", 'proud'),
      ],
    },
    moth: {
      intro: [
        l('baron_whiskers', 'Wait, is that the chemist? My clerks warned me about your smells!', 'alert'),
        l('dr_mottle', 'A bag of gas above an open flame, Baron? My dear fellow, did nobody ask a chemist?', 'smug'),
        l('baron_whiskers', 'I need no lecture from a flying medicine cabinet! Open fire!', 'fierce'),
        l('dr_mottle', 'Very well. Then I shall have to show you.', 'neutral'),
      ],
      defeat: [
        l('baron_whiskers', 'My paint! It is bubbling! What dreadful stuff did you throw at my ship?!', 'alert'),
        l('dr_mottle', 'A mild acid, Baron. The smell of burning is your cologne.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('baron_whiskers', 'What is that ridiculous long thing? You are blocking two lanes of my sky!', 'alert'),
        l('tilda_tock', 'She is a dachshund, sir. She is meant to be long.', 'neutral'),
        l('baron_whiskers', 'Then you shall pay the toll twice! Once for each end!', 'smug'),
        l('tilda_tock', 'I have left something for you just there. Do come and look at it.', 'smug'),
      ],
      defeat: [
        l('baron_whiskers', 'It was a bomb! I flew right up to it! I even leaned in!', 'alert'),
        l('tilda_tock', 'Thank you for being so punctual, Baron.', 'proud'),
      ],
    },
  },

  boss_arachne: {
    terrier: {
      intro: [
        l('arachne', "Well now. That scruffy plane, that stubborn chin. You are Buster Hound's boy, aren't you?", 'smug'),
        l('barnaby', "Barnaby. My uncle's map brought me straight to your door, ma'am. Did he come through here?", 'neutral'),
        l('arachne', 'He knocked like a gentleman and paid in full. Let us see if his nephew has the same manners.', 'smug'),
        l('barnaby', "I'll wipe my boots once your children stop shooting at me!", 'fierce'),
      ],
      defeat: [
        l('arachne', 'Not quite his grace, dear, but twice his stubbornness. Check your post desk when you land.', 'smug'),
        l('barnaby', "You're sending word? Much obliged, Lady Arachne.", 'proud'),
        l('arachne', 'I sold him forty yards of my best line, and I keep my receipts. Mind the furnaces below.', 'neutral'),
      ],
    },
    broadhead: {
      intro: [
        l('arachne', 'Oh dear. A bull in my parlour. You are going to ruin six weeks of weaving.', 'smug'),
        l('sgt_bruiser', "Ma'am. I'm here for the Post. Didn't come to tear your curtains.", 'neutral'),
        l('arachne', 'Every soldier says that right before he tears the curtains. Children, wrap him up.', 'fierce'),
        l('sgt_bruiser', "You're welcome to try, Lady. I've flown through worse than silk.", 'fierce'),
      ],
      defeat: [
        l('arachne', 'Mercy, what a dreadful noise. You cut clean through my best threads.', 'alert'),
        l('sgt_bruiser', "Webs cleared. Sorry about the parlour, ma'am. Somebody get this stuff off my nose.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('arachne', 'Sparks, in my house? Do you have any idea how well silk burns?', 'alert'),
        l('pippa_spark', "They say silk can't take a shock. Let's find out!", 'smug'),
        l('arachne', 'Children, catch this little firefly before she burns the house down!', 'fierce'),
        l('pippa_spark', "Careful! I'm faster than I look!", 'proud'),
      ],
      defeat: [
        l('arachne', 'My loom is smoking and my hair is standing on end. Go and bother somebody else, child.', 'alert'),
        l('pippa_spark', 'Zip, zap, no more loom! Tell me you saw that second barrel roll.', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('arachne', 'Ah—a moth in my parlour. You are either remarkably brave or terribly short-sighted, doctor.', 'smug'),
        l('dr_mottle', 'Neither, madam. Your silk does not burn, so I brought something that melts it.', 'neutral'),
        l('arachne', 'How delightfully rude. Let us see if your little bottles dissolve quicker than my children bite.', 'fierce'),
        l('dr_mottle', 'For science, madam. Please try not to thrash.', 'smug'),
      ],
      defeat: [
        l('arachne', 'You melted my finest thread in three seconds flat. Never darken my door again.', 'alert'),
        l('dr_mottle', 'It melted beautifully. I shall keep a tiny piece for my notebook.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('arachne', 'Most guests rush about in here, dear. You are sitting perfectly still.', 'neutral'),
        l('tilda_tock', 'So are you, ma’am. I thought we might see who gets bored first.', 'smug'),
        l('arachne', 'I once waited a whole winter for one fly.', 'smug'),
        l('tilda_tock', 'I once waited nine years for a clock to strike. Shall we?', 'proud'),
      ],
      defeat: [
        l('arachne', 'Caught in somebody else’s trap. At my age. How embarrassing.', 'alert'),
        l('tilda_tock', 'Yours are much prettier, ma’am. Mine only go bang.', 'proud'),
      ],
    },
  },

  boss_rook: {
    terrier: {
      intro: [
        l('rook_calloway', "Well, well. Buster's pup, flying straight into the back room without even knocking.", 'smug'),
        l('barnaby', "Rook Calloway. My uncle wrote your name on his map, right next to the smugglers.", 'fierce'),
        l('rook_calloway', "He trusted me with his plane, kid, not his wallet. Ante up—let's see if you inherited his hands.", 'smug'),
        l('barnaby', "Deal the cards, Rook. I'll beat the answers out of you if I have to.", 'fierce'),
      ],
      defeat: [
        l('rook_calloway', 'Whoa, easy, pup! You won, fair and square. I fold.', 'alert'),
        l('barnaby', 'Then talk. What were you hauling for Buster?', 'fierce'),
        l('rook_calloway', "Not over the radio. I'll come by the Post and tell you there.", 'smug'),
      ],
    },
    broadhead: {
      intro: [
        l('rook_calloway', "Hold on, that's Sergeant Bruiser. Thought you'd retired.", 'alert'),
        l('sgt_bruiser', "Winghound Post still flies, Calloway. And you've owed me two crates of flares since '26.", 'fierce'),
        l('rook_calloway', "Ancient history, Sarge! Sit down, draw five, and let's settle it gentleman-style.", 'smug'),
        l('sgt_bruiser', "I don't play cards, Rook. I flip tables.", 'fierce'),
      ],
      defeat: [
        l('rook_calloway', "Still hits like a freight train, Sarge. Keep the crates—they're yours.", 'alert'),
        l('sgt_bruiser', "Table's flipped. Next time, keep your boys away from the mail.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('rook_calloway', 'Wait—is that the little courier who beat my fastest pilot in the Ridge Express race?', 'smug'),
        l('pippa_spark', "By a mile, Calloway! And I wasn't even trying.", 'proud'),
        l('rook_calloway', "Cocky little spark. Let's see how you handle a tighter room and my smoke screen.", 'fierce'),
        l('pippa_spark', 'Deal fast! I get twitchy when people stall.', 'smug'),
      ],
      defeat: [
        l('rook_calloway', "Alright, alright—you're quick. You knew my move before I did.", 'alert'),
        l('pippa_spark', 'Saw your tell, Rook. You always dip your left wing in the smoke!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('rook_calloway', "Dr. Mottle? Didn't think a proper scientist would visit a place like this.", 'smug'),
        l('dr_mottle', 'I left the proper job, Mr. Calloway. I am here about the odd things in your crates.', 'neutral'),
        l('rook_calloway', 'Nobody looks in my crates without playing a hand first, Doc.', 'fierce'),
        l('dr_mottle', 'I count very small things for a living. Do shuffle carefully.', 'smug'),
      ],
      defeat: [
        l('rook_calloway', "Never playing odds against a chemist again. My paint's peeling off.", 'alert'),
        l('dr_mottle', 'It is only maths, Mr. Calloway. Better luck next time.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('rook_calloway', 'Tilda Tock. You fixed my roulette wheel once. It hasn’t paid me a penny since.', 'smug'),
        l('tilda_tock', 'I fixed it, Mr. Calloway. You asked me to. It is fair now.', 'neutral'),
        l('rook_calloway', 'Nobody wanted it fair! Boys, show the lady the door!', 'fierce'),
        l('tilda_tock', 'I would not use that door. I was standing by it a minute ago.', 'smug'),
      ],
      defeat: [
        l('rook_calloway', 'You mined the door AND the window. Who does that?', 'alert'),
        l('tilda_tock', 'Somebody who has met you before, Mr. Calloway.', 'proud'),
      ],
    },
  },

  boss_ignis: {
    terrier: {
      intro: [
        l('ignis', "Another hound in my foundry? Your uncle couldn't stand the heat, and neither will you.", 'fierce'),
        l('barnaby', 'You knew Buster? What was a mail pilot buying from a foundry this deep?', 'alert'),
        l('ignis', 'Iron, and no questions asked. Show me you can take the heat before you ask any more!', 'fierce'),
        l('barnaby', "Turn it up, then, Vulcan! I'm coming through!", 'fierce'),
      ],
      defeat: [
        l('ignis', "Hah! You beat me fair and square. You're as tough as Buster after all.", 'proud'),
        l('barnaby', 'Then tell me what he had made down here.', 'neutral'),
        l('ignis', "Parts for a set of bellows, paid for in stamps. Ask Odile. I'll send her the old order.", 'smug'),
      ],
    },
    broadhead: {
      intro: [
        l('ignis', "Now that's a proper plane! Built for a fight, not for parcels.", 'proud'),
        l('sgt_bruiser', 'Solid steel, big fella. Built to take a hammer.', 'neutral'),
        l('ignis', "Good! I've been wanting to hit something that won't break on the first swing!", 'fierce'),
        l('sgt_bruiser', "Swing away, Vulcan. Let's see whose iron cracks first.", 'fierce'),
      ],
      defeat: [
        l('ignis', "Hardly a dent in you! Best scrap I've had all season.", 'proud'),
        l('sgt_bruiser', 'Good bout. You hit like my old drill sergeant.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('ignis', "What's this gnat buzzing round my fires? You'll roast your wings off!", 'fierce'),
        l('pippa_spark', "You're solid iron from top to toe! Oh, this is going to be so much fun!", 'proud'),
        l('ignis', "Little witch! Let's see how your sparks like a bucket of melted iron!", 'fierce'),
        l('pippa_spark', 'Ooh, hot metal! You know that conducts, right?', 'smug'),
      ],
      defeat: [
        l('ignis', 'Gah! I’m tingling all over! You little lightning bug!', 'alert'),
        l('pippa_spark', 'Shocking, isn’t it? I love it down here. It’s so warm!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('ignis', 'A chemist in my foundry? Keep your bottles away from my fires!', 'alert'),
        l('dr_mottle', 'You bring the heat, Master Vulcan, and I bring the acid. Do you know what it does to red-hot iron?', 'smug'),
        l('ignis', 'I know what my furnace does to a smart mouth! Boys, turn up the heat!', 'fierce'),
        l('dr_mottle', 'Splendid. Let us see who melts first.', 'neutral'),
      ],
      defeat: [
        l('ignis', 'You ate holes in my best furnace! Take your bottles and go!', 'alert'),
        l('dr_mottle', 'A lovely furnace, truly. I took notes the whole time.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('ignis', 'A clockmaker? In my foundry? My smallest hammer weighs more than your plane!', 'smug'),
        l('tilda_tock', 'It is a very good hammer. It lands a little late, though. Listen.', 'neutral'),
        l('ignis', 'LATE?! Forty years I’ve swung that hammer!', 'fierce'),
        l('tilda_tock', 'And forty years a little late. Hold still, I will show you.', 'smug'),
      ],
      defeat: [
        l('ignis', 'Hah! Tick, tick, BOOM! Now that is honest work! Who made those casings?', 'proud'),
        l('tilda_tock', 'I did. The steel was yours. I always buy the best.', 'proud'),
      ],
    },
  },

  boss_purrdition: {
    terrier: {
      intro: [
        l('purrdition', 'Halt, little hound! You burst into my Sanctum unannounced, with soot on your boots!', 'fierce'),
        l('barnaby', "Sorry about the carpet, Your Majesty. Uncle Buster's map says your crown hums when you sulk.", 'smug'),
        l('purrdition', 'Insolent pup! That is a royal hum! Strike up the organ, and teach him some respect!', 'fierce'),
        l('barnaby', "Sounds flat to me. Let's give it a tap!", 'fierce'),
      ],
      defeat: [
        l('purrdition', 'My crown! You cracked it! Listen to it ring... how dare you!', 'alert'),
        l('barnaby', "Hold on, that's not gold under the soot. That's bronze. That's a bell.", 'alert'),
        l('purrdition', 'Out! Get out of my Sanctum before I send your Post the bill!', 'fierce'),
      ],
    },
    broadhead: {
      intro: [
        l('purrdition', 'An iron-clad ruffian in my cathedral? Tell me you at least brought an invitation!', 'fierce'),
        l('sgt_bruiser', "Got my invitation right here, Your Majesty. It's belt-fed.", 'neutral'),
        l('purrdition', 'How dare you! Choir, throw this brute out of my church!', 'fierce'),
        l('sgt_bruiser', "Loudest sermon I've ever sat through. Let's wrap it up.", 'fierce'),
      ],
      defeat: [
        l('purrdition', 'My organ! My robes! You have the manners of a cannonball!', 'alert'),
        l('sgt_bruiser', 'Church is out. Everybody go home.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('purrdition', 'Who let a crackling little street-urchin smash through my rose window?!', 'alert'),
        l('pippa_spark', 'Several windows, actually! It’s so echoey in here! Listen to this!', 'smug'),
        l('purrdition', 'Silence! Nobody upstages the Crimson Sovereign in his own house!', 'fierce'),
        l('pippa_spark', 'Too late! Here comes the encore!', 'proud'),
      ],
      defeat: [
        l('purrdition', 'My crown is ringing like a dinner gong! Out, you little tornado!', 'alert'),
        l('pippa_spark', 'Sorry about the crown! And the organ! And the other organ!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('purrdition', 'Wait, I know you. You are the man who tested my crown ten years ago!', 'alert'),
        l('dr_mottle', 'I am, Your Majesty. I sent you the corrected results this morning. Do not touch the letter. It burns.', 'smug'),
        l('purrdition', 'You dared to say my crown is not gold?! Burn him!', 'fierce'),
        l('dr_mottle', 'I said it is bronze, painted over with lead. Let us check.', 'neutral'),
      ],
      defeat: [
        l('purrdition', 'You took the shine off! You ruined my finest piece!', 'alert'),
        l('dr_mottle', 'Bell bronze, just as I said. Whoever cast it did lovely work.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('purrdition', 'Who dares to tick in my Sanctum? I hear ticking!', 'fierce'),
        l('tilda_tock', 'That is me, Your Majesty. Your organ is half a beat behind, so I brought something to help.', 'neutral'),
        l('purrdition', 'My organ is never behind! The world is EARLY!', 'fierce'),
        l('tilda_tock', 'Then you will want to stand back in three, two...', 'smug'),
      ],
      defeat: [
        l('purrdition', 'You blew up my organ! On the beat! That makes it worse!', 'alert'),
        l('tilda_tock', 'It was the first time all evening that anything was on the beat.', 'proud'),
      ],
    },
  },

  boss_vault_king: {
    terrier: {
      intro: [
        l('vault_king', 'Another Hound! Your uncle still owes me for four hundred brass gear teeth!', 'smug'),
        l('barnaby', 'Wait, Buster was buying gear teeth? When?!', 'alert'),
        l('vault_king', 'When? Why, the last order came in this very spring! Now pay up or be shot down!', 'fierce'),
        l('barnaby', "This spring?! Don't you dare close that book until I've read every line!", 'fierce'),
      ],
      defeat: [
        l('vault_king', 'My spotless books, full of holes! Very well, I am billing Winghound Post!', 'alert'),
        l('barnaby', 'Send the whole invoice, King. Every date, every last tooth!', 'fierce'),
      ],
    },
    broadhead: {
      intro: [
        l('vault_king', 'An armed plane, next to my gold? Unacceptable! Stop him!', 'fierce'),
        l('sgt_bruiser', "Relax, banker. I'm not robbing you. I just fly through whatever's in the way.", 'neutral'),
        l('vault_king', "Every dent in my ship costs more than your whole pension! Shoot him down!", 'fierce'),
        l('sgt_bruiser', 'I open safes the loud way. Brace your doors.', 'fierce'),
      ],
      defeat: [
        l('vault_king', 'My gold trim! Do you know what this ship costs to insure?!', 'alert'),
        l('sgt_bruiser', 'I’d like to make a withdrawal. There. Done.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('vault_king', 'Halt! Your crackling is making my counting machines count wrong!', 'alert'),
        l('pippa_spark', 'Gold, copper, silver! It’s like you built a giant wire, just for me!', 'proud'),
        l('vault_king', 'Preposterous! Guards, stop her before she blows every fuse I own!', 'fierce'),
        l('pippa_spark', 'Too late! Coming in hot!', 'smug'),
      ],
      defeat: [
        l('vault_king', 'Every fuse on the ship is blown! My abacus is smoking!', 'alert'),
        l('pippa_spark', 'Sorry about the lights! See you next time!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('vault_king', 'Dr. Mottle?! You lost your job testing gold! What are you doing in my Treasury?', 'alert'),
        l('dr_mottle', 'Testing your gold, Your Majesty. Almost no acid can harm it. Almost.', 'smug'),
        l('vault_king', 'Acid?! On my gold?! Shut the gates and shoot that moth down at once!', 'fierce'),
        l('dr_mottle', 'I mixed it fresh this morning. Hold still, please.', 'neutral'),
      ],
      defeat: [
        l('vault_king', 'You melted my crest! I shall have you fired twice!', 'alert'),
        l('dr_mottle', 'Real gold, all of it. My compliments. Good day, sir.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('vault_king', 'Miss Tock! You made the time locks on my vaults. Have you come to look after them?', 'neutral'),
        l('tilda_tock', 'I have come about a parcel of mine, sir. You took it, and it never reached my customer.', 'fierce'),
        l('vault_king', 'Goods held for debt stay held! That is what vaults are FOR!', 'fierce'),
        l('tilda_tock', 'I built those locks, sir. I know exactly when they open.', 'smug'),
      ],
      defeat: [
        l('vault_king', 'Every lock on the ship just opened at once! How did you do that?!', 'alert'),
        l('tilda_tock', 'I set them for four minutes past. It is four minutes past.', 'proud'),
      ],
    },
  },

  boss_nyx_void: {
    terrier: {
      intro: [
        l('nyx_void', "Barnaby Hound. Four years since that race, and you still drift left when you're angry.", 'smug'),
        l('barnaby', "You stole Buster's charts, Nyx! Four years without a word, and now his compass points straight at you!", 'fierce'),
        l('nyx_void', "I took what I was owed, pup. Turn round before you break something you can't mend.", 'fierce'),
        l('barnaby', 'Not until I know what you did with him!', 'fierce'),
      ],
      defeat: [
        l('nyx_void', 'You cracked my ring... fine. You want your uncle? Ask him why he never came home.', 'alert'),
        l('barnaby', "Nyx—wait! What's that supposed to mean?!", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('nyx_void', 'Sergeant Bruiser. Still flying for a Hound who never tells his friends the whole story.', 'smug'),
        l('sgt_bruiser', "I followed Buster through storms, Baroness. I'll follow the boy down here too.", 'fierce'),
        l('nyx_void', 'Loyalty is a heavy thing to carry in the dark, Sergeant. Go home. This sky is mine.', 'fierce'),
        l('sgt_bruiser', "Never could read a map. I just go through what's on it.", 'fierce'),
      ],
      defeat: [
        l('nyx_void', 'You cracked my ring. You still hit hard, Sergeant.', 'alert'),
        l('sgt_bruiser', 'Rings, stars, tricks. None of it was armour.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('nyx_void', 'The little racer? Odile is sending children down into the dark now?', 'smug'),
        l('pippa_spark', "I'm faster than your lamps, Baroness! Is this whole place yours? Bet I can lap it!", 'proud'),
        l('nyx_void', 'If you don’t know the way, speed just gets you lost sooner, little spark.', 'fierce'),
        l('pippa_spark', 'Hold on to your maps! Here I come!', 'smug'),
      ],
      defeat: [
        l('nyx_void', "You clipped my ring. Don't boast too loudly down here, spark.", 'alert'),
        l('pippa_spark', 'I lapped it! Somebody write that down!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('nyx_void', 'Dr. Mottle. I wondered when you would leave your desk and come to look for yourself.', 'smug'),
        l('dr_mottle', 'Good evening, Baroness. It is colder than I remember, and the compass is humming.', 'neutral'),
        l('nyx_void', 'You always asked one question too many, Mottle. Even a chemist runs out of air down here.', 'fierce'),
        l('dr_mottle', 'No air is a nuisance for my fires, true. I shall make do.', 'smug'),
      ],
      defeat: [
        l('nyx_void', 'Well played, doctor. Keep your bottles away from what’s below.', 'alert'),
        l('dr_mottle', 'Even the dark has a boiling point. Remarkable.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('nyx_void', 'You are a long way from your workbench, clockmaker.', 'smug'),
        l('tilda_tock', 'I heard ticking, Baroness. I followed it down. It was not yours.', 'neutral'),
        l('nyx_void', 'Then you heard more than most. Go home, before you hear the rest.', 'fierce'),
        l('tilda_tock', 'I never leave until I know what makes the noise.', 'fierce'),
      ],
      defeat: [
        l('nyx_void', 'You let me fly into every one of those. Patient. I hate patient.', 'alert'),
        l('tilda_tock', 'You are always in a hurry, Baroness. It is easy to plan around.', 'proud'),
      ],
    },
  },

  boss_maw_leviathan: {
    terrier: {
      intro: [
        l('charybdis', 'Another little spark rattling down my throat. Your uncle flew more quietly than you.', 'neutral'),
        l('barnaby', "You knew Buster? The machine is shaking itself loose. What are you sitting on down here?", 'alert'),
        l('charybdis', 'Something older than your maps, little hound. Keep your guns quiet or I will swallow them whole.', 'fierce'),
        l('barnaby', "I need to see what's underneath your lantern, Charybdis. Move aside!", 'fierce'),
      ],
      defeat: [
        l('charybdis', 'Hush. You will wake it.', 'alert'),
        l('barnaby', "Wait, the whole sea floor just rolled over. That wasn't her...", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('charybdis', 'So much iron, sinking down to me. You will sit hard in my belly, old hound.', 'neutral'),
        l('sgt_bruiser', "I've eaten in worse mess halls than you, big girl. Open wide.", 'fierce'),
        l('charybdis', 'Loud, blunt, and too big to swallow. The deep crushes things like you.', 'fierce'),
        l('sgt_bruiser', "It can try. Mind your teeth.", 'fierce'),
      ],
      defeat: [
        l('charybdis', 'Too much iron, too much noise... sink past my lantern, soldier.', 'alert'),
        l('sgt_bruiser', "Choked on me. Most of 'em do.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('charybdis', 'Little crackling minnow, darting between my teeth. Do you know how deep you are?', 'neutral'),
        l('pippa_spark', "Big teeth, slow jaw. I like my odds! Just don't sneeze while I'm in here!", 'smug'),
        l('charybdis', 'Noisy little spark. Come closer to the lantern and catch your breath.', 'fierce'),
        l('pippa_spark', 'No thanks! Bye!', 'proud'),
      ],
      defeat: [
        l('charybdis', 'Stung my tongue like a hornet... go on, quick spark.', 'alert'),
        l('pippa_spark', 'I’m out! Never doing that again. Maybe once.', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('charybdis', 'Sweet and bitter smoke on your wings. You smell like the bottles that sink down here.', 'neutral'),
        l('dr_mottle', 'What a remarkable creature. I should warn you, my cargo is very bad for the stomach.', 'smug'),
        l('charybdis', 'Everything softens in the deep eventually, little moth.', 'fierce'),
        l('dr_mottle', 'Your digestion is about to become very interesting.', 'neutral'),
      ],
      defeat: [
        l('charybdis', 'Bitter! Sour! Out of my throat, chemist!', 'alert'),
        l('dr_mottle', 'I did warn you not to swallow it.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('charybdis', 'Tick, tick, tick. What a small loud heart you have, little one.', 'neutral'),
        l('tilda_tock', 'That is not my heart, ma’am. I would not swallow it if I were you.', 'neutral'),
        l('charybdis', 'I swallow everything, sooner or later.', 'fierce'),
        l('tilda_tock', 'Later, then. I set it for later.', 'smug'),
      ],
      defeat: [
        l('charybdis', 'It went off... in my cheek. Twice. Go, little ticking thing.', 'alert'),
        l('tilda_tock', 'I am sorry about the second one. There is always a second one.', 'proud'),
      ],
    },
  },

  boss_solarius_light: {
    terrier: {
      intro: [
        l('solarius', 'Ah, the terrier with the compass. Tell me, does your uncle know you are climbing into his choir?', 'smug'),
        l('barnaby', "You've seen Buster?! The storm under the Maw just woke up—where is he?!", 'alert'),
        l('solarius', 'I will answer, pilot, once you have shown me how you fly!', 'fierce'),
        l('barnaby', "Ring your bells, Solarius. I'm getting every word out of you!", 'fierce'),
      ],
      defeat: [
        l('solarius', 'The Keeper is flat by a quarter tone, hound. He has been since the winter. I ought to have said.', 'alert'),
        l('barnaby', "The Keeper...? Buster's been down there holding that note since winter?!", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('solarius', 'A flying tank, up here among the bells? How wonderful.', 'smug'),
        l('sgt_bruiser', 'Bright up here. Makes a big golden target easy to aim at.', 'neutral'),
        l('solarius', 'Then let us hear what your guns can sing!', 'fierce'),
        l('sgt_bruiser', 'Short, loud, and right on beat.', 'fierce'),
      ],
      defeat: [
        l('solarius', 'Beautiful flying, Sergeant. The bells ring for you.', 'proud'),
        l('sgt_bruiser', 'Lights out. Best fight I had all war.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('solarius', 'Lightning, all the way up here? Care to race a beam of light, little pilot?', 'smug'),
        l('pippa_spark', 'Fast as light, are you? Good—I was starting to get bored!', 'proud'),
        l('solarius', 'Magnificent! Fly straight, and sing with us!', 'fierce'),
        l('pippa_spark', "I'm already humming! Let's go!", 'proud'),
      ],
      defeat: [
        l('solarius', 'Ha! You actually beat my light! The choir salutes you, spark.', 'proud'),
        l('pippa_spark', 'That was brilliant! Can we go again?!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('solarius', 'A moth, flying into a bright light? Surely you know how that ends, doctor.', 'smug'),
        l('dr_mottle', 'I do. I have always wanted to know what colour I can turn it.', 'neutral'),
        l('solarius', 'How delightful! Step into the light and find out!', 'fierce'),
        l('dr_mottle', 'Gladly. Mind your stained glass.', 'smug'),
      ],
      defeat: [
        l('solarius', 'Green smoke, all over my gold... you are an artist of sorts, doctor.', 'proud'),
        l('dr_mottle', 'Green, as it turns out. It suits the windows.', 'proud'),
      ],
    },
    dachshund: {
      intro: [
        l('solarius', 'Welcome, little maker of clocks! Here it is always noon!', 'proud'),
        l('tilda_tock', 'Always? Then how do you know when to have tea?', 'alert'),
        l('solarius', 'We do not have tea! We have GLORY!', 'fierce'),
        l('tilda_tock', 'Oh dear. We had better get you a clock.', 'smug'),
      ],
      defeat: [
        l('solarius', 'Ha! For one moment it was one o’clock! I have never seen one o’clock!', 'proud'),
        l('tilda_tock', 'It is a very nice time. I will leave you a watch.', 'proud'),
      ],
    },
  },
};

export type BossRematchTier = 'grudge' | 'respect' | 'lullaby' | 'watch';

interface RematchLinePair {
  intro: string;
  defeat: string;
}

/**
 * 4-Tier Boss Rematch Escalation across all 9 bosses:
 * - grudge: kills === 1
 * - respect: kills >= 2 (pre-S7)
 * - lullaby: played('S7') .. pre-S11
 * - watch: played('S11')
 */
export const BOSS_REMATCH_TIERS: Record<ActBossKind, Record<BossRematchTier, RematchLinePair>> = {
  boss_zeppelin: {
    grudge: {
      intro: 'I doubled the guns and I doubled the toll! You will not make a fool of me twice!',
      defeat: 'Blast it all, that was my spare flag! Go on, hound. I need a repair crew.',
    },
    respect: {
      intro: 'Ha! Winghound Post on schedule! Crew, show this ace a proper welcome!',
      defeat: 'Well flown, pilot. No tolls for you until next Tuesday.',
    },
    lullaby: {
      intro: 'My whole ship has been humming like a kettle since Tuesday! Tell me you know what is shaking the clouds!',
      defeat: 'Go lower, then! Whatever is humming down there is ruining my tea!',
    },
    watch: {
      intro: 'An inspection, for the Watch! Let us see if the Post can still shoot!',
      defeat: 'Splendid form, as always! Give Buster my grudging regards over the kettle.',
    },
  },
  boss_arachne: {
    grudge: {
      intro: 'I made the silk twice as thick this time, dear. Let us see you cut through that.',
      defeat: 'Still sharp, still rude. Bring a present next time, will you?',
    },
    respect: {
      intro: 'There you are. I knew your engine before I saw you.',
      defeat: 'Neatly done. Go on through, ace.',
    },
    lullaby: {
      intro: 'Every thread in my house is humming, dear. It is like living inside a cello.',
      defeat: 'Hurry down, then. My webs will not hold if that hum gets any louder.',
    },
    watch: {
      intro: 'The new Watch passes through my parlour! Come, let us both keep in practice.',
      defeat: 'Fine flying. Tell Odile I am sending her two spools of my best silk.',
    },
  },
  boss_rook: {
    grudge: {
      intro: 'Fresh deck, thicker smoke, and I checked my own sleeves twice. Sit down and ante up!',
      defeat: 'Still know all my moves? Alright, alright, you win.',
    },
    respect: {
      intro: 'My favourite regular at the back-room table! Sit down, ace. Let’s play a clean hand.',
      defeat: 'Never bet against Winghound Post. Go on through.',
    },
    lullaby: {
      intro: 'Even the lanterns down here are swinging in rhythm. Whatever this thing is, it’s rattling my floorboards.',
      defeat: 'Go and sort it out, ace. My boys are spooked enough as it is.',
    },
    watch: {
      intro: 'Off to the Watch? Good. Get some practice in on me first.',
      defeat: 'Sharp as ever. See you at Odile’s when the kettle’s on.',
    },
  },
  boss_ignis: {
    grudge: {
      intro: 'I made it twice as hot for you! Let’s see you laugh at that!',
      defeat: 'Stubborn iron! Beaten twice! Go on, before you put all my fires out!',
    },
    respect: {
      intro: 'Good! A proper fight at last! Show me what those guns can do today!',
      defeat: 'Honest metal and honest flying. Good work, pilot.',
    },
    lullaby: {
      intro: 'There’s cold air coming up from below, pilot, and all my pipes are singing!',
      defeat: 'Take the heat and go down! Whatever is shaking the ground is your job, not mine!',
    },
    watch: {
      intro: 'Off to the Watch? Come and warm up at a proper fire first!',
      defeat: 'Good and strong. Tell Buster his bellows will last another ten years easy.',
    },
  },
  boss_purrdition: {
    grudge: {
      intro: 'I had my crown made three times stronger! Come and face the Choir again!',
      defeat: 'Again?! Take your racket out of my Sanctum!',
    },
    respect: {
      intro: 'The ace of Winghound Post returns. Very well! Music, for a worthy guest!',
      defeat: 'A fine performance. The Crimson Sovereign lets you pass.',
    },
    lullaby: {
      intro: 'My crown has not stopped humming since yesterday! My whole Sanctum is out of tune!',
      defeat: 'Go and stop whatever is doing it, pilot, before my choir goes mad!',
    },
    watch: {
      intro: 'Ah, the Watch! Come, make some noise with me!',
      defeat: 'Magnificent! The whole Sanctum is in tune today.',
    },
  },
  boss_vault_king: {
    grudge: {
      intro: 'You owe me interest now, pilot! You will pay for every dent!',
      defeat: 'My profits! My lovely gold! I am raising the price of stamps!',
    },
    respect: {
      intro: 'I have opened an account in your name, pilot. Let us see what you are worth!',
      defeat: 'Paid in full, and painfully. You may pass.',
    },
    lullaby: {
      intro: 'Every coin in the Treasury is rattling like a dance band! Tell me you can explain it!',
      defeat: 'Go and stop that shaking at once! My gold is falling off its shelves!',
    },
    watch: {
      intro: 'The Watch, at my door? Very well, let us see if the Post is still worth its stamps!',
      defeat: 'All settled. Remind Buster that he still owes me for 1927.',
    },
  },
  boss_nyx_void: {
    grudge: {
      intro: 'I’ve mended the ring since last time. Let’s see if that was luck.',
      defeat: 'Not luck, then. Fly carefully down there.',
    },
    respect: {
      intro: 'That was a good approach. You’re finally learning.',
      defeat: 'Good flying. Go on, you earned it.',
    },
    lullaby: {
      intro: 'You shake it loose a piece at a time. At least I do it on purpose.',
      defeat: "I'm getting him out. Stand in front of that if you like.",
    },
    watch: {
      intro: 'New hand on the watch? Past me first.',
      defeat: "You'll do. Fridays are mine.",
    },
  },
  boss_maw_leviathan: {
    grudge: {
      intro: 'Back in my current so soon, sharp spark? My lantern burns brighter this time.',
      defeat: 'Sharp little thing... go on past, then.',
    },
    respect: {
      intro: 'I know the sound of that engine. Come, little one. Show me.',
      defeat: 'Steady little spark. The deep lets you pass.',
    },
    lullaby: {
      intro: 'It stirs beneath my ribs when your engines pass. Fly softly or wake the dark.',
      defeat: 'Easy, old girl. Just passing through the lantern light.',
    },
    watch: {
      intro: 'The Watch comes down again. Stay close to my lantern, little hound.',
      defeat: 'It hums so gently tonight. Go safely, Watch.',
    },
  },
  boss_solarius_light: {
    grudge: {
      intro: 'The choir sings louder this time, pilot. Let us see if you can keep up!',
      defeat: 'You sing loud for a fellow keeping watch over a storm.',
    },
    respect: {
      intro: 'The ace is back! Fly well, pilot. The whole Spire is watching!',
      defeat: 'That sounded good today, Solarius. Keep it going until I’m back.',
    },
    lullaby: {
      intro: 'The whole Spire trembles with the hum below. Come up into the light, pilot!',
      defeat: 'That sounded good today, Solarius. Keep it going until I’m back.',
    },
    watch: {
      intro: 'The Watch rises to check the bells! Sing with us, pilot!',
      defeat: 'In tune, from top to bottom. Clear skies to the Watch.',
    },
  },
};

export function resolveBossRematchTier(
  bossKind: BossKindId,
  playedBeats: readonly string[],
  bossKills?: Partial<Record<BossKindId, number>>
): BossRematchTier {
  if (playedBeats.includes('S11')) return 'watch';
  if (playedBeats.includes('S7')) return 'lullaby';
  const kills = bossKills?.[bossKind] ?? 0;
  if (kills >= 2) return 'respect';
  return 'grudge';
}

export function getPilotBossMeeting(
  bossKind: ActBossKind,
  planeId: StarterPlaneId
): BossMeetingScript {
  return PILOT_BOSS_MEETINGS[bossKind][planeId];
}

export function getBossRematchLines(
  bossKind: ActBossKind,
  moment: 'intro_again' | 'defeat_again',
  planeId: StarterPlaneId,
  playedBeats: readonly string[],
  bossKills?: Partial<Record<BossKindId, number>>
): RadioLine[] {
  const tier = resolveBossRematchTier(bossKind, playedBeats, bossKills);
  const pair = BOSS_REMATCH_TIERS[bossKind][tier];
  const bossSpeaker = BOSS_SPEAKER_ID[bossKind];
  const pilotSpeaker = PILOT_SPEAKER_ID[planeId];

  if (moment === 'intro_again') {
    return [l(bossSpeaker, pair.intro, tier === 'watch' ? 'proud' : 'fierce')];
  }

  // Solarius & Charybdis repeat defeats where Barnaby speaks the clean replacement line
  if (
    bossKind === 'boss_solarius_light' &&
    (tier === 'respect' || tier === 'lullaby' || tier === 'grudge')
  ) {
    return [l(pilotSpeaker, pair.defeat, 'proud')];
  }
  if (bossKind === 'boss_maw_leviathan' && tier === 'lullaby') {
    return [l(pilotSpeaker, pair.defeat, 'neutral')];
  }

  return [l(bossSpeaker, pair.defeat, tier === 'watch' ? 'proud' : 'alert')];
}

/** One-time radio line when entering the first Sky Event node on a save. */
const FIRST_SKY_EVENT_LINE: Record<StarterPlaneId, string> = {
  terrier: "Weather's turning strange. That's no ordinary wind. Stay sharp!",
  broadhead: "Nasty bit of weather. Keep calm and fly straight through it.",
  swift: "Whoa, my ears just popped! This sky's got tricks. Let's go!",
  moth: 'Fascinating. That is not normal weather at all. Do be careful.',
  dachshund: 'The weather is early today. It is not usually like this. Mind yourselves.',
};

/** One-time radio line when launching the first Altitude 1+ ("Old Weather") climb. */
const FIRST_ALTITUDE_LINE: Record<StarterPlaneId, string> = {
  terrier: "The Old Weather's thicker up here, and the cats are twice as jumpy. Stay sharp.",
  broadhead: 'Old Weather. Heavy, cold and mean. Keep your guard up.',
  swift: "Ooh, crackly clouds! And everybody up here wants a fight!",
  moth: 'The Old Weather is stronger up here, and everyone is in a foul mood. Splendid.',
  dachshund: 'Old Weather. Everything up here runs a little fast. I shall run a little slow.',
};

export function buildFirstSkyEventChatter(planeId: StarterPlaneId): RadioTransmission {
  return {
    id: 'world_first_sky_event',
    priority: 'event',
    lines: [l(PILOT_SPEAKER_ID[planeId], FIRST_SKY_EVENT_LINE[planeId], 'alert')],
  };
}

export function buildFirstAltitudeChatter(planeId: StarterPlaneId): RadioTransmission {
  return {
    id: 'world_first_altitude_1',
    priority: 'event',
    lines: [l(PILOT_SPEAKER_ID[planeId], FIRST_ALTITUDE_LINE[planeId], 'fierce')],
  };
}
