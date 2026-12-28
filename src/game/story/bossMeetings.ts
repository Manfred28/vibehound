/**
 * Complete 36 Pilot × Boss first meetings (4 lines) & first defeats (2–3 lines),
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
};

const l = (speaker: RadioSpeakerId, text: string, mood?: RadioLine['mood']): RadioLine =>
  mood ? { speaker, text, mood } : { speaker, text };

/**
 * All 36 bespoke Pilot × Boss first meetings (4 lines each) and first defeats (2–3 lines each).
 */
export const PILOT_BOSS_MEETINGS: Record<ActBossKind, Record<StarterPlaneId, BossMeetingScript>> = {
  boss_zeppelin: {
    terrier: {
      intro: [
        l('baron_whiskers', 'Halt, terrier! That brass rattletrap is three seasons in arrears on Imperial Sunset Duties!', 'smug'),
        l('barnaby', 'My uncle paid his crossing dues in copper twenty years ago, Baron. Check your ledger.', 'fierce'),
        l('baron_whiskers', 'Buster Hound left an unpaid tab and a scuff on my gondola! You shall settle both in scrap!', 'fierce'),
        l('barnaby', "Only thing I'm settling today is that gasbag. Clear the lane!", 'fierce'),
      ],
      defeat: [
        l('baron_whiskers', 'My pennant! My hand-stitched ballast! You fly just as recklessly as your uncle did!', 'alert'),
        l('barnaby', "Take it as a receipt, Baron. Tell the customs buoys I'm heading lower.", 'proud'),
      ],
    },
    broadhead: {
      intro: [
        l('baron_whiskers', 'Good heavens—an armoured broadhead? Who issued a heavy trench-gunner a postal permit?', 'alert'),
        l('sgt_bruiser', 'Winghound Post, sir. Carrying three hundred pounds of cast iron and zero patience.', 'neutral'),
        l('baron_whiskers', "Barbaric! A gentleman's airship settles disputes with brass salutes, not flying battering rams!", 'fierce'),
        l('sgt_bruiser', 'Then brace your bow, Baron. Here comes my salute.', 'fierce'),
      ],
      defeat: [
        l('baron_whiskers', 'My forward trim! Punctured like a picnic ham! I am wiring the Admiralty at once!', 'alert'),
        l('sgt_bruiser', "Tell 'em Sgt. Bruiser sends his regards. Big balloon, big hole.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('baron_whiskers', 'Hold still, you crackling little menace! My radar-whiskers cannot even stamp your hull number!', 'alert'),
        l('pippa_spark', "You're charging toll on air, Baron? Catch me first and I'll pay double!", 'smug'),
        l('baron_whiskers', 'Insolent spark-jockey! Batteries, box that swift in before she singes my rigging!', 'fierce'),
        l('pippa_spark', 'Ooh, hydrogen and high voltage! Stand back, everybody!', 'proud'),
      ],
      defeat: [
        l('baron_whiskers', 'My moustache! Static-curled to the roots! Out of my sky, you little lightning bolt!', 'alert'),
        l('pippa_spark', "All that gas and not one spark plug. Well—there's one now!", 'proud'),
      ],
    },
    moth: {
      intro: [
        l('baron_whiskers', 'Wait—is that a moth-wing chemist? My customs clerks warned me about unlicensed vapours!', 'alert'),
        l('dr_mottle', 'Hydrogen lift-cells over brass burners, Baron? My dear fellow, did nobody consult a chemist?', 'smug'),
        l('baron_whiskers', 'Imperial engineering requires no lecture from a flying apothecary! Open ports!', 'fierce'),
        l('dr_mottle', 'Very well. Consider this a peer review.', 'neutral'),
      ],
      defeat: [
        l('baron_whiskers', 'My lacquer! It is bubbling! What dreadful vinegar did you throw at my dreadnought?!', 'alert'),
        l('dr_mottle', 'Mild nitric reagent, Baron. Highly flammable, with a top note of cologne.', 'proud'),
      ],
    },
  },

  boss_arachne: {
    terrier: {
      intro: [
        l('arachne', "Well now. That strut-work, that scuffed cowling—you are Buster Hound's boy, aren't you?", 'smug'),
        l('barnaby', "Barnaby. Uncle's chart brought me straight to your shaft, ma'am. Did he pass through?", 'neutral'),
        l('arachne', 'He knocked like a gentleman and paid in good brass. Let us see if his nephew has the same manners.', 'smug'),
        l('barnaby', "I'll wipe my boots once your spinners stop shooting at my rudder!", 'fierce'),
      ],
      defeat: [
        l('arachne', 'Not quite his grace, dear, but twice his stubbornness. Check your post desk when you land.', 'smug'),
        l('barnaby', "You're sending word? Much obliged, Lady Arachne.", 'proud'),
        l('arachne', 'Forty yards of my best work does not vanish without a receipt. Mind the furnaces below.', 'neutral'),
      ],
    },
    broadhead: {
      intro: [
        l('arachne', 'Oh dear. A heavy iron bull in my silk parlour. You are going to ruin six weeks of rigging.', 'smug'),
        l('sgt_bruiser', "Ma'am. Escort business for the Post. Didn't come to snag your curtains.", 'neutral'),
        l('arachne', 'Every soldier says that right before he tears the drapes. Children, wrap his prop.', 'fierce'),
        l('sgt_bruiser', "You're welcome to try, Lady. My cowling's seen thicker wire than silk.", 'fierce'),
      ],
      defeat: [
        l('arachne', 'Mercy, what a dreadful noise. You cut clean through my anchor cables.', 'alert'),
        l('sgt_bruiser', "Webs cleared. Apologies for the parlour, ma'am—somebody hose down my nose.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('arachne', 'A little swift trailing blue sparks through my rafters? Do you have any notion what dry silk costs?', 'alert'),
        l('pippa_spark', "Silk's an insulator, isn't it? Let's test how much voltage it takes to disagree!", 'smug'),
        l('arachne', 'Children, catch this little firefly before she turns my loom into a lantern!', 'fierce'),
        l('pippa_spark', "Careful! I'm faster on the rebound!", 'proud'),
      ],
      defeat: [
        l('arachne', 'My spindles are smoking and my hair is standing on end. Go bother the foundry, child.', 'alert'),
        l('pippa_spark', 'Zip, zap, no more loom! Tell me you saw that second barrel roll.', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('arachne', 'Ah—a moth in my parlour. You are either remarkably brave or terribly short-sighted, doctor.', 'smug'),
        l('dr_mottle', 'Neither, madam. Your annealed cavern silk resists flame, which is why I brought a solvent.', 'neutral'),
        l('arachne', 'How delightfully rude. Let us see if your little bottles dissolve quicker than my children bite.', 'fierce'),
        l('dr_mottle', 'For science, madam. Please try not to thrash.', 'smug'),
      ],
      defeat: [
        l('arachne', 'You melted my prize anchor-strand in three seconds flat. Never darken my rafters again.', 'alert'),
        l('dr_mottle', 'Dissolved cleanly at room temperature. I shall keep a tiny swatch for my notebook.', 'proud'),
      ],
    },
  },

  boss_rook: {
    terrier: {
      intro: [
        l('rook_calloway', "Well, well. Buster's pup, flying straight into the back room without even flashing a lamp.", 'smug'),
        l('barnaby', "Rook Calloway. Uncle's chart had your name inked right beside the contraband lanes.", 'fierce'),
        l('rook_calloway', "He trusted me with his plane, kid, not his wallet. Ante up—let's see if you inherited his hands.", 'smug'),
        l('barnaby', "Deal the cards, Rook. I'm taking answers out of your hide if I have to.", 'fierce'),
      ],
      defeat: [
        l('rook_calloway', 'Whoa—easy, pup! Straight hand, clean win. I fold.', 'alert'),
        l('barnaby', 'Then talk. What were you hauling for Buster?', 'fierce'),
        l('rook_calloway', "Not over an open wire. Meet me at the Post door—I'll bring the manifest.", 'smug'),
      ],
    },
    broadhead: {
      intro: [
        l('rook_calloway', "Hold the shutters—that's Sergeant Bruiser's broadhead. Thought the old escort squad retired.", 'alert'),
        l('sgt_bruiser', "Winghound Post still flies, Calloway. And you still owe me two crates of flare shells from '26.", 'fierce'),
        l('rook_calloway', "Ancient history, Sarge! Sit down, draw five, and let's settle it gentleman-style.", 'smug'),
        l('sgt_bruiser', "I don't play cards, Rook. I flip tables.", 'fierce'),
      ],
      defeat: [
        l('rook_calloway', "Still hits like a freight train, Sarge. Keep the crates—they're yours.", 'alert'),
        l('sgt_bruiser', "Table's flipped. Next time keep your runners out of the mail lanes.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('rook_calloway', 'Wait—is that the little courier who beat my fastest runner on the Ridge Express?', 'smug'),
        l('pippa_spark', "By four lengths, Calloway! And I wasn't even running my spare coil.", 'proud'),
        l('rook_calloway', "Cocky little spark. Let's see how you handle a tighter room and my smoke screen.", 'fierce'),
        l('pippa_spark', 'Deal fast! I get twitchy when people stall.', 'smug'),
      ],
      defeat: [
        l('rook_calloway', "Alright, alright—you're quick. You read my break before I even banked.", 'alert'),
        l('pippa_spark', 'Saw your tell, Rook. You always dip your left wing in the smoke!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('rook_calloway', "Dr. Mottle? Didn't figure an Imperial assayer would slump down to a smugglers' roost.", 'smug'),
        l('dr_mottle', 'Former assayer, Mr. Calloway. I am here to audit the rather unusual freight on your manifest.', 'neutral'),
        l('rook_calloway', 'Nobody audits my back room without putting skin on the felt, Doc.', 'fierce'),
        l('dr_mottle', 'I count molecules for a living. Do shuffle carefully.', 'smug'),
      ],
      defeat: [
        l('rook_calloway', "Never playing odds against a chemist again. My paint's peeling off the fuselage.", 'alert'),
        l('dr_mottle', 'Simple probability, Mr. Calloway. Better luck with the next experiment.', 'proud'),
      ],
    },
  },

  boss_ignis: {
    terrier: {
      intro: [
        l('ignis', "Another brass-nosed hound in my smelter? Your uncle didn't bring enough draft to cool my hearth—neither do you.", 'fierce'),
        l('barnaby', 'You knew Buster? What was a mail pilot buying from a foundry this deep?', 'alert'),
        l('ignis', 'Heavy iron, thick patience, and silence. Show me if your struts hold heat before you ask questions!', 'fierce'),
        l('barnaby', "Turn up the bellows, Vulcan—I'm coming through!", 'fierce'),
      ],
      defeat: [
        l('ignis', "Hah! Cooled my dampers fair and square. You've got Buster's iron ribs after all.", 'proud'),
        l('barnaby', 'Then tell me what he forged down here.', 'neutral'),
        l('ignis', "Bellows brass, stamped with a Post mark. Ask Odile—I'll wire the foundry slip upstairs.", 'smug'),
      ],
    },
    broadhead: {
      intro: [
        l('ignis', "Now that's proper plate! A broadhead forged for flak, not pretty paper parcels.", 'proud'),
        l('sgt_bruiser', 'Hundred and twenty rivets of boiler steel, big fella. Built to take a hammer.', 'neutral'),
        l('ignis', "Good! Been itching to test my slag-hammers on an airframe that won't fold on the first ring!", 'fierce'),
        l('sgt_bruiser', "Swing away, Vulcan. Let's see whose iron cracks first.", 'fierce'),
      ],
      defeat: [
        l('ignis', "By the crucible—your hull barely blushed. Finest scrap I've had all season.", 'proud'),
        l('sgt_bruiser', 'Good bout. You hit like my old drill sergeant.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('ignis', "What's this buzzing gnat doing over my crucibles? One thermal will roast your wings off!", 'fierce'),
        l('pippa_spark', "You're solid cast iron from nose to rudder! Oh, this is going to conduct beautifully!", 'proud'),
        l('ignis', "Little wire-witch! Let's see how your sparks like six hundred pounds of molten slag!", 'fierce'),
        l('pippa_spark', 'Ooh, hot metal! Watch your earthing strap!', 'smug'),
      ],
      defeat: [
        l('ignis', 'Gah—my relays are welded shut! You little lightning-bug!', 'alert'),
        l('pippa_spark', 'Grounded! Literally grounded. Best updrafts in the sky down here.', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('ignis', 'A chemist in my foundry? Keep your glass vials away from my temper-baths!', 'alert'),
        l('dr_mottle', 'You bring the heat, Master Vulcan, and I bring the reagents. Do you know what acid does to red-hot iron?', 'smug'),
        l('ignis', 'I know what my furnace does to a smart mouth! Stokers, flood the flue!', 'fierce'),
        l('dr_mottle', 'Splendid. Let us observe the reaction rate.', 'neutral'),
      ],
      defeat: [
        l('ignis', 'Pitted my best furnace plate right down to the rivets. Take your bottles and fly on!', 'alert'),
        l('dr_mottle', 'An exemplary crucible, truly. I took thorough notes throughout.', 'proud'),
      ],
    },
  },

  boss_purrdition: {
    terrier: {
      intro: [
        l('purrdition', 'Halt, little hound! You burst into my Ashen Sanctum unannounced, tracking cloud-soot across my nave!', 'fierce'),
        l('barnaby', "Sorry about the carpet, Your Majesty. Uncle Buster's chart said your crown hums when you sulk.", 'smug'),
        l('purrdition', 'Insolent pup! That note is royal resonance! Strike the organ pipes—teach him reverence!', 'fierce'),
        l('barnaby', "Sounds flat to me. Let's give it a tap!", 'fierce'),
      ],
      defeat: [
        l('purrdition', 'My crown—cracked clear through the brim! Listen to it ring... how dare you!', 'alert'),
        l('barnaby', "Hold on—that's not gold under the soot. That's bell bronze.", 'alert'),
        l('purrdition', 'Out! Take your uncouth ears out of my sanctum before I send the bill to your Post!', 'fierce'),
      ],
    },
    broadhead: {
      intro: [
        l('purrdition', 'An iron-clad ruffian in my cathedral? Tell me you at least brought an invitation!', 'fierce'),
        l('sgt_bruiser', "Got my invitation right here, Your Majesty. It's belt-fed.", 'neutral'),
        l('purrdition', 'Blasphemy! Choir-guns, raise the ash-curtain and scour this brute from my aisle!', 'fierce'),
        l('sgt_bruiser', "Loudest sermon I've ever sat through. Let's wrap it up.", 'fierce'),
      ],
      defeat: [
        l('purrdition', 'My pipes! My vestments! You have the manners of a trench mortar!', 'alert'),
        l('sgt_bruiser', 'Church is out. Form up and clear the smoke.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('purrdition', 'Who let a crackling little street-urchin smash through my rose window?!', 'alert'),
        l('pippa_spark', 'Several windows, actually! Your acoustics in here are wild—watch what a coil-pop does!', 'smug'),
        l('purrdition', 'Silence! Nobody upstages the Crimson Sovereign in his own choir!', 'fierce'),
        l('pippa_spark', 'Too late! Here comes the encore!', 'proud'),
      ],
      defeat: [
        l('purrdition', 'My crown is ringing like a dinner gong! Out of my nave, you little tornado!', 'alert'),
        l('pippa_spark', 'Sorry about the crown! And the organ! And the other organ!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('purrdition', 'Wait—I know that wing-cut. You are the assayer who inspected my regalia ten years ago!', 'alert'),
        l('dr_mottle', 'I am, Your Majesty. I sent a corrected assay card this morning; it may have been slightly corrosive.', 'smug'),
        l('purrdition', 'You dared call my royal crown impure?! Burn the heretic from the rafters!', 'fierce'),
        l('dr_mottle', 'Impure? No—I called it lead-washed bell bronze. Let us verify.', 'neutral'),
      ],
      defeat: [
        l('purrdition', 'My gilding—stripped bare! You ruined my finest piece!', 'alert'),
        l('dr_mottle', 'Bell bronze beneath common lead. I owe your foundryman an apology; it is quite lovely work.', 'proud'),
      ],
    },
  },

  boss_vault_king: {
    terrier: {
      intro: [
        l('vault_king', 'Another Hound! Your uncle still carries an open requisition for four hundred brass gear-teeth—payable on delivery!', 'smug'),
        l('barnaby', 'Wait—Buster bought clockwork gears from the Treasury? When?!', 'alert'),
        l('vault_king', 'When? Why, his courier settled the latest shipment this very spring! Now pay the surcharge or be liquidated!', 'fierce'),
        l('barnaby', "This spring?! Don't you dare close that ledger until I've read every line!", 'fierce'),
      ],
      defeat: [
        l('vault_king', 'My spotless quarterly ledger—perforated! Very well, I am billing Winghound Post directly!', 'alert'),
        l('barnaby', 'Send the whole invoice, King. Every date, every brass tooth!', 'fierce'),
      ],
    },
    broadhead: {
      intro: [
        l('vault_king', 'An unlicensed armoured escort crossing the Bullion Rail? Unacceptable—open the reserve chutes!', 'fierce'),
        l('sgt_bruiser', "Relax, banker. I'm not robbing your train; I just fly through whatever blocks the lane.", 'neutral'),
        l('vault_king', "Every dent in my hull costs more than your entire squadron's pension! Liquidate him!", 'fierce'),
        l('sgt_bruiser', 'I open safes the loud way. Brace your doors.', 'fierce'),
      ],
      defeat: [
        l('vault_king', 'My bullion trim! Do you know what the insurance premium on this fuselage is?!', 'alert'),
        l('sgt_bruiser', 'Withdrawal complete. Troops get paid tonight.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('vault_king', 'Halt, unlicensed courier! Your crackling frame is interfering with my counting-engines!', 'alert'),
        l('pippa_spark', 'Gold, copper, silver—you built a giant flying wire, just for me!', 'proud'),
        l('vault_king', 'Preposterous! Guards, ground this manic little spark before she fuses my vaults!', 'fierce'),
        l('pippa_spark', 'Watch the current! Coming in hot!', 'smug'),
      ],
      defeat: [
        l('vault_king', 'Every fuse on the bullion deck is blown! My abacus is smoking!', 'alert'),
        l('pippa_spark', 'Short circuit, long payday! See you next quarter!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('vault_king', 'Dr. Mottle?! You were dismissed from the Imperial Assay Board—what business have you in my Treasury?', 'alert'),
        l('dr_mottle', 'A private check on your bullion purity, Your Majesty. Gold resists nearly every acid. Nearly.', 'smug'),
        l('vault_king', 'Aqua regia?! On my hull?! Seal the coin-gates and shoot that moth down at once!', 'fierce'),
        l('dr_mottle', 'One part nitric, three parts hydrochloric. Hold still, please.', 'neutral'),
      ],
      defeat: [
        l('vault_king', 'You dissolved my crest! My royal stamp! I shall have your licence revoked twice!', 'alert'),
        l('dr_mottle', 'Pure twenty-two karat—my compliments to the mint. Good day, sir.', 'proud'),
      ],
    },
  },

  boss_nyx_void: {
    terrier: {
      intro: [
        l('nyx_void', "Barnaby Hound. Four years since the third pylon, and you still drift left when you're angry.", 'smug'),
        l('barnaby', "You stole Buster's charts, Nyx! Four years without a word—now his compass drops straight to you!", 'fierce'),
        l('nyx_void', "I didn't steal a thing I wasn't owed, pup. Turn that biplane round before you break something you can't mend.", 'fierce'),
        l('barnaby', 'Not until I know what you did with him. Hold your line!', 'fierce'),
      ],
      defeat: [
        l('nyx_void', 'Cracked my meridian ring... fine. You want your uncle? Ask him why he never came home.', 'alert'),
        l('barnaby', "Nyx—wait! What's that supposed to mean?!", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('nyx_void', 'Sergeant Bruiser. Still flying escort for a Hound who never tells his wingmen the whole brief.', 'smug'),
        l('sgt_bruiser', "I flew behind Buster in the storms, Baroness. I'll fly behind the boy down here too.", 'fierce'),
        l('nyx_void', 'Loyalty is a heavy ballast in the dark, Sergeant. This sky is already mapped, and it is mine.', 'fierce'),
        l('sgt_bruiser', "Never could read a map. I just go through what's on it.", 'fierce'),
      ],
      defeat: [
        l('nyx_void', 'Cracked my outer ring. You still hit like the old guard, Sergeant.', 'alert'),
        l('sgt_bruiser', 'Rings, stars, tricks. None of it was armour.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('nyx_void', 'The Ridge Express courier? Odile is sending children down into the dark now?', 'smug'),
        l('pippa_spark', "I'm faster than your lamps, Baroness! Mapped this whole abyss, did you? Bet I can lap it!", 'proud'),
        l('nyx_void', 'Speed without a bearing just gets you lost quicker, little spark. Let me show you the edge.', 'fierce'),
        l('pippa_spark', 'Hold onto your star-charts! Coming around the outside!', 'smug'),
      ],
      defeat: [
        l('nyx_void', "You clipped my meridian vane. Don't boast too loud down here, spark.", 'alert'),
        l('pippa_spark', 'I lapped it! Somebody write that down!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('nyx_void', 'Dr. Mottle. I wondered when my former assayer would stop reading the plates and come look for himself.', 'smug'),
        l('dr_mottle', 'Good evening, Baroness. Your darkroom is colder than I recall—and the compass needle is singing.', 'neutral'),
        l('nyx_void', 'You always asked one question too many, Mottle. Even a chemist runs out of air down here.', 'fierce'),
        l('dr_mottle', 'A vacuum is awkward for my flames, true. I shall simply improvise.', 'smug'),
      ],
      defeat: [
        l('nyx_void', 'Well played, doctor. Keep your reagents away from the deep.', 'alert'),
        l('dr_mottle', 'Even the dark has a boiling point. Remarkable.', 'proud'),
      ],
    },
  },

  boss_maw_leviathan: {
    terrier: {
      intro: [
        l('charybdis', 'Another brass spark rattling down my throat. Your kin used to fly quieter than you.', 'neutral'),
        l('barnaby', "You know Buster's pieces? The machine is shaking itself loose—what are you sitting on down here?", 'alert'),
        l('charybdis', 'Something older than your maps, little hound. Keep your guns quiet or I will swallow them whole.', 'fierce'),
        l('barnaby', "I need to see what's underneath your lantern, Charybdis. Move aside!", 'fierce'),
      ],
      defeat: [
        l('charybdis', 'Hush. You will wake it.', 'alert'),
        l('barnaby', "Wait—the whole trench just rolled over. That wasn't her...", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('charybdis', 'Heavy iron sinking down the current. You will sit hard in my belly, old hound.', 'neutral'),
        l('sgt_bruiser', "I've eaten in worse mess halls than you, big girl. Open wide.", 'fierce'),
        l('charybdis', 'Loud, blunt, and too big for my gullet. Let us see if your rivets hold the pressure.', 'fierce'),
        l('sgt_bruiser', "Pressure's just weather. Hold your teeth.", 'fierce'),
      ],
      defeat: [
        l('charybdis', 'Too much iron, too much noise... sink past my lantern, soldier.', 'alert'),
        l('sgt_bruiser', "Choked on me. Most of 'em do.", 'proud'),
      ],
    },
    swift: {
      intro: [
        l('charybdis', 'Little crackling minnow, darting between my teeth. Do you know how deep you are?', 'neutral'),
        l('pippa_spark', "Big teeth, slow jaw—I like my odds! Just don't sneeze while I'm in the draft!", 'smug'),
        l('charybdis', 'Noisy little spark. Come closer to the lantern and catch your breath.', 'fierce'),
        l('pippa_spark', 'Pass! Banking hard!', 'proud'),
      ],
      defeat: [
        l('charybdis', 'Stung my tongue like a hornet... go on, quick spark.', 'alert'),
        l('pippa_spark', 'Out through the gills! Never doing that again. Maybe once.', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('charybdis', 'Sweet and bitter smoke on your wings. You smell like the brass jars that sink down from the spires.', 'neutral'),
        l('dr_mottle', 'A remarkable acoustic biology—though I should warn you, my cargo is deeply indigestible.', 'smug'),
        l('charybdis', 'Everything softens in the deep eventually, little moth.', 'fierce'),
        l('dr_mottle', 'Your digestion is about to become very interesting.', 'neutral'),
      ],
      defeat: [
        l('charybdis', 'Bitter! Sour as brine-copper! Out of my throat, chemist!', 'alert'),
        l('dr_mottle', 'I did warn you not to swallow it.', 'proud'),
      ],
    },
  },

  boss_solarius_light: {
    terrier: {
      intro: [
        l('solarius', 'Ah—the terrier with the brass compass. Tell me, does your uncle know you are climbing into his choir?', 'smug'),
        l('barnaby', "You've seen Buster?! The storm under the Maw just woke up—where is he?!", 'alert'),
        l('solarius', 'Before I answer, pilot, prove your wings can hold a note in the zenith glare!', 'fierce'),
        l('barnaby', "Ring your bells, Solarius. I'm getting every word out of you!", 'fierce'),
      ],
      defeat: [
        l('solarius', 'The Keeper is flat by a quarter tone, hound. He has been since the winter. I ought to have said.', 'alert'),
        l('barnaby', "The Keeper...? Buster's been down there holding that note since winter?!", 'alert'),
      ],
    },
    broadhead: {
      intro: [
        l('solarius', 'An iron war-bird ascending into pure bronze song? How wonderfully improbable.', 'smug'),
        l('sgt_bruiser', 'Bright up here. Makes a big golden target easy to aim at.', 'neutral'),
        l('solarius', 'Then let us hear what chord a flak cannon strikes against the Spire!', 'fierce'),
        l('sgt_bruiser', 'Short, loud, and right on beat.', 'fierce'),
      ],
      defeat: [
        l('solarius', 'Remarkable stick-work, Sergeant. The bells ring clear for you.', 'proud'),
        l('sgt_bruiser', 'Lights out. Best fight I had all war.', 'proud'),
      ],
    },
    swift: {
      intro: [
        l('solarius', 'A swift trailing lightning into the solar zenith? Care to race a beam of noon, little pilot?', 'smug'),
        l('pippa_spark', 'Fast as light, are you? Good—I was starting to get bored!', 'proud'),
        l('solarius', 'Magnificent! Hold your wingtips steady and sing with the Spire!', 'fierce'),
        l('pippa_spark', "My coils are already humming! Let's go!", 'proud'),
      ],
      defeat: [
        l('solarius', 'Ha! You actually cut inside my noon arc! The choir salutes you, spark.', 'proud'),
        l('pippa_spark', 'My coils are singing! Can we go again?!', 'proud'),
      ],
    },
    moth: {
      intro: [
        l('solarius', 'A glass-laden moth rising into blinding light? Surely you know the proverb, doctor.', 'smug'),
        l('dr_mottle', 'Pure solar resonance. I have always wanted to observe what compound stains it.', 'neutral'),
        l('solarius', 'How delightfully scientific! Step into the choir-beam and test your theory!', 'fierce'),
        l('dr_mottle', 'Gladly. Mind your stained glass.', 'smug'),
      ],
      defeat: [
        l('solarius', 'Emerald smoke across my golden nave... truly, you are an artist of sorts, doctor.', 'proud'),
        l('dr_mottle', 'Acid green, as it turns out. Lovely in leaded glass.', 'proud'),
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
      intro: 'Double-bolted my ballast and doubled the toll! You will not puncture my dignity twice!',
      defeat: 'Blast it all—that was my spare pennant! Keep flying, hound, I am calling the shipyards!',
    },
    respect: {
      intro: 'Ha! Winghound Post on schedule! Guns to salute, crew—show this ace a proper sunset broadside!',
      defeat: 'Clean pass, pilot. The customs buoys will log you as exempt until next Tuesday.',
    },
    lullaby: {
      intro: 'My whole hull has been humming like a brass kettle since Tuesday! Tell me you know what is shaking the clouds!',
      defeat: 'Go lower, then! Whatever is buzzing under the cloud floor is ruining my tea service!',
    },
    watch: {
      intro: 'Courtesy inspection for the Watch! Let us see if the Post still keeps its cannons oiled!',
      defeat: 'Splendid form, as always! Give Buster my grudging regards over the kettle.',
    },
  },
  boss_arachne: {
    grudge: {
      intro: 'Double-gauge anchor silk this morning, dear. Let us see how neatly your wings clip through it.',
      defeat: 'Still sharp, still rude. Leave a coil of wire at the gate next time, will you?',
    },
    respect: {
      intro: 'Right on the warm draft. My looms knew your engine pitch before you cleared the shaft.',
      defeat: 'Clean weave, clean cut. Pass through, ace—the cavern draft is yours.',
    },
    lullaby: {
      intro: 'Every strand in my loom is vibrating in D-flat, dear. The whole shaft is ringing like a cello.',
      defeat: 'Hurry down, then. My rafters will not stay strung if that hum grows any louder.',
    },
    watch: {
      intro: 'The new Watch passes through my parlour! Come, let us keep both our reflexes braided tight.',
      defeat: 'Fine flying. Tell Odile I sent two spools of fresh harness-silk on the evening wire.',
    },
  },
  boss_rook: {
    grudge: {
      intro: 'Fresh deck, thicker smoke, and I checked my own sleeves twice. Sit down and ante up!',
      defeat: 'Still reading my bank-angle? Alright, alright—you win the pot.',
    },
    respect: {
      intro: 'My favourite regular at the back-room table! Deal fast, ace—let us run a clean five-card hand.',
      defeat: 'Never bet against Winghound Post on a straight run. Lane is clear.',
    },
    lullaby: {
      intro: 'Even the lanterns down here are swinging in rhythm. Whatever Buster built is rattling my floorboards.',
      defeat: 'Go find the rest of the pieces, ace. My smugglers are spooked enough as it is.',
    },
    watch: {
      intro: 'Post watch on patrol? Good—keep the rust off your trigger on my smoke screen first.',
      defeat: 'Sharp as ever. See you by Odile’s doorway when the kettle whistles.',
    },
  },
  boss_ignis: {
    grudge: {
      intro: 'Ran the dampers twice as hot for your return! Let us see if your struts still laugh at slag!',
      defeat: 'Stubborn iron! Cooled my hearth a second time—go on before you quench the whole floor!',
    },
    respect: {
      intro: 'Good! A proper forge-test walks right down the flue. Show me how your barrels hold temper today!',
      defeat: 'Honest metal and honest flying. My anvil salutes you, pilot.',
    },
    lullaby: {
      intro: 'My bellows are pulling cold air up from below, pilot—and the iron pipes are singing back at them!',
      defeat: 'Take the heat and go down! Whatever is shaking the bedrock belongs to your Post!',
    },
    watch: {
      intro: 'Watch shift through the Molten Core! Come warm your cowling against a proper crucible!',
      defeat: 'Tempered and true. Tell Buster his bellows plates are holding another ten years easy.',
    },
  },
  boss_purrdition: {
    grudge: {
      intro: 'I had my crown riveted in triple brass! Come and test your nerve against the Choir again!',
      defeat: 'Again?! My nave—my acoustics! Take your racket out of my sanctum!',
    },
    respect: {
      intro: 'The ace of Winghound Post returns to the aisle. Very well—raise the organ pipes for a worthy soloist!',
      defeat: 'A thunderous recital. The Crimson Sovereign grants you safe passage.',
    },
    lullaby: {
      intro: 'My crown has not stopped humming since yesterday! The very pillars of my Sanctum are out of tune!',
      defeat: 'Go silence whatever is rattling my bronze, pilot—before the choir loses its pitch entirely!',
    },
    watch: {
      intro: 'Ah, the keepers of the dusk route! Come—let us tune the organ pipes against your thunder!',
      defeat: 'Magnificent resonance! The Sanctum rings on pitch today.',
    },
  },
  boss_vault_king: {
    grudge: {
      intro: 'Compound interest is now in effect, pilot! Every dent from last quarter shall be collected in full!',
      defeat: 'My margins! My gilded trim! I am adding a hazard surcharge to your entire postal district!',
    },
    respect: {
      intro: 'Opening an Approved Adversary ledger for your approach. Let us audit your firepower properly!',
      defeat: 'Account balanced—painfully. Proceed through the bullion lanes with my grudging seal.',
    },
    lullaby: {
      intro: 'Every coin-drawer in the Treasury is rattling in six-eight time! Tell me your Post has an explanation!',
      defeat: 'Settle that tremor below at once! Half my bullion stacks are marching off their shelves!',
    },
    watch: {
      intro: 'A Watch inspection on the Bullion Rail? Very well—let us see if the Post is still worth its stamps!',
      defeat: 'Ledger cleared. Send Buster a reminder that his 1927 requisition is still on file.',
    },
  },
  boss_nyx_void: {
    grudge: {
      intro: 'Tightened the meridian ring since your last pass. Let us see if that was luck.',
      defeat: 'Not luck, then. Keep your nose straight in the dark.',
    },
    respect: {
      intro: 'Steady approach, clean line. You finally learned to read the lamps.',
      defeat: 'Clean cut through the dark. You earned the lane.',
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
      defeat: 'Easy, old girl... slip past the lantern light, then.',
    },
    respect: {
      intro: 'I know that engine beat on the dark tide. Come—test your wings against my draft.',
      defeat: 'Steady little spark. The deep lets you pass.',
    },
    lullaby: {
      intro: 'It stirs beneath my ribs when your engines pass. Fly softly or wake the dark.',
      defeat: 'Easy, old girl. Just passing through the lantern light.',
    },
    watch: {
      intro: 'The Watch glides down the throat. Swim steady by my lantern, little hound.',
      defeat: 'A gentle hum in the trench tonight. Fly clear, Watch.',
    },
  },
  boss_solarius_light: {
    grudge: {
      intro: 'I pitched the choir higher for your return, pilot. Let us see if your wings still hold the chord!',
      defeat: 'You sing loud for a fellow keeping watch over a storm.',
    },
    respect: {
      intro: 'The ace climbs into noon once more! Hold your bearing—the Spire greets you in full brass!',
      defeat: 'The Spire rang clear today, Solarius. Hold the chord until I am back.',
    },
    lullaby: {
      intro: 'Every cable in the Spire trembles with the deep chord below. Climb through the glare, pilot!',
      defeat: 'The Spire rang clear today, Solarius. Hold the chord until I am back.',
    },
    watch: {
      intro: 'The Watch rises to check the bells! Sing with the choir, pilot—the brass holds true!',
      defeat: 'Pitch true from zenith to trench. Clear skies for the Watch.',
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
  terrier: "Weather's turning odd—that's not ordinary cloud-shear. Hold your stick steady!",
  broadhead: "Crosswind's got teeth up here. Trim the flaps and fly straight through it.",
  swift: "Whoa, feel that barometric drop! This sky's got tricks—let's dance!",
  moth: 'Fascinating atmospheric anomaly—not ordinary cloud-shear at all. Mind the instruments.',
};

/** One-time radio line when launching the first Altitude 1+ ("Old Weather") climb. */
const FIRST_ALTITUDE_LINE: Record<StarterPlaneId, string> = {
  terrier: "Old Weather's thicker up on this shelf. Every stray patrol's twice as touchy—fly sharp.",
  broadhead: 'Old Weather air—heavy, cold, and mean. Keep the iron up front.',
  swift: "Ooh, thin air and crackly clouds! Every patrol up here's spoiling for a sprint!",
  moth: 'Old Weather pressure shelf. Higher volatility across every patrol—splendid test conditions.',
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
