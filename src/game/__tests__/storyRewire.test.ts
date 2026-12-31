import { describe, expect, it } from 'vitest';
import { ALL_STARTER_PLANE_IDS, STARTER_PLANES } from '../airframes/starterPlanes';
import { BOSS_KINDS } from '../enemies/enemyMeta';
import { FLIGHT_LOGS } from '../challenges/flightLogs';
import { CHART_PAGES, getPageStatus } from '../meta/chartPages';
import { createDefaultMetaSave } from '../meta/metaProgression';
import { migrateMetaSave } from '../persistence/saveMigration';
import {
  getBossDefeatChatter,
  getBossIntroChatter,
  getBossStoryIds,
  RADIO_SPEAKERS,
  resolveSpeakerPortraitUrl,
} from '../radioChatter';
import { ACT_BOSS_POOLS, getBossEntry } from '../runMap/mapGenerator';
import { COLD_OPEN_SCENE, getBiomeDispatch } from '../story/biomeDispatches';
import {
  BOSS_REMATCH_TIERS,
  buildFirstAltitudeChatter,
  buildFirstSkyEventChatter,
  PILOT_BOSS_MEETINGS,
  resolveBossRematchTier,
} from '../story/bossMeetings';
import { hasMandatoryDefeatTag, holdsFirstMeeting, voiceForStory } from '../story/bossStoryLines';
import { getSeenBossWireEntries } from '../story/bossWireArchive';
import { getBaronGreeting, getBaronRumor, getHangarBenchNote } from '../story/hubChatter';
import { MAIN_SCENES } from '../story/mainScenes';
import { pickOdileLine } from '../story/odileLines';
import { getAmbientDeskRemark, getPresentPostCast, POST_BANTER } from '../story/postBanter';
import { getDueArc, getJoinScene } from '../story/pilotScenes';
import { getDueScene, getLogbook } from '../story/postStory';
import type { MetaSaveState } from '../types';

const S9_SPOILERS = /\bkeeper\b|\bwinding\b|\bkey\b/i;

function makeMeta(patch: Partial<MetaSaveState> = {}): MetaSaveState {
  return { ...createDefaultMetaSave(), ...patch };
}

describe('Story Rewire & Living Post', () => {
  it('unifies canonical boss names and removes Bell-Keeper / Iron Rook / Baron Ignis collisions', () => {
    const allPoolEntries = [
      ...ACT_BOSS_POOLS[1],
      ...ACT_BOSS_POOLS[2],
      ...ACT_BOSS_POOLS[3],
    ];
    for (const entry of allPoolEntries) {
      expect(entry.name).toBe(getBossEntry(entry.kind).name);
      expect(entry.name).not.toMatch(/Baron Ignis|Iron Rook|Purr-dition/i);
      expect(entry.subtitle).not.toMatch(/Bell-Keeper/i);
    }
    expect(RADIO_SPEAKERS.purrdition.role).not.toMatch(/Bell-Keeper/i);
    expect(RADIO_SPEAKERS.ignis.name).toBe('Ignis von Vulcan');
    expect(RADIO_SPEAKERS.rook_calloway.name).toBe('Rook Calloway');
    expect(STARTER_PLANES.moth.unlockRequirementText).toContain('House Call');
    expect(STARTER_PLANES.dachshund.unlockRequirementText).toContain('Eight-Day Clock');
  });

  it('provides 45 distinct bespoke Pilot x Boss first meetings (4 lines) and first defeats (2-3 lines) without pre-S9 spoilers', () => {
    const seenIntros = new Set<string>();
    const seenDefeats = new Set<string>();
    for (const planeId of ALL_STARTER_PLANE_IDS) {
      for (const boss of BOSS_KINDS) {
        const script = PILOT_BOSS_MEETINGS[boss][planeId];
        expect(script.intro).toHaveLength(4);
        expect(script.defeat.length).toBeGreaterThanOrEqual(2);
        expect(script.defeat.length).toBeLessThanOrEqual(3);

        const introSig = script.intro.map((l) => `${l.speaker}:${l.text}`).join('|');
        const defeatSig = script.defeat.map((l) => `${l.speaker}:${l.text}`).join('|');
        expect(seenIntros.has(introSig)).toBe(false);
        expect(seenDefeats.has(defeatSig)).toBe(false);
        seenIntros.add(introSig);
        seenDefeats.add(defeatSig);

        for (const line of script.intro) {
          expect(line.speaker in RADIO_SPEAKERS).toBe(true);
          expect(line.text.trim().length).toBeGreaterThan(0);
          expect(line.text).not.toMatch(S9_SPOILERS);
        }
        // Only Solarius's S8->S9 defeat introduces "The Keeper" (first canon mention).
        const allowKeeperReveal = boss === 'boss_solarius_light' && planeId === 'terrier';
        for (const line of script.defeat) {
          expect(line.speaker in RADIO_SPEAKERS).toBe(true);
          expect(line.text.trim().length).toBeGreaterThan(0);
          if (!allowKeeperReveal) {
            expect(line.text).not.toMatch(S9_SPOILERS);
          }
        }
      }
    }
    expect(seenIntros.size).toBe(45);
    expect(seenDefeats.size).toBe(45);
  });

  it('gives held/pre-gate contacts 2 lines, flags mandatory defeat tags, and fixes Nyx post-S9 & Solarius/Charybdis lines', () => {
    expect(holdsFirstMeeting('boss_vault_king', { playedBeats: [], totalWins: 0, planeId: 'terrier' })).toBe(true);
    const heldVaultIntro = voiceForStory(
      getBossIntroChatter('boss_vault_king', []).transmission,
      'boss_vault_king',
      'intro_again',
      { playedBeats: [], totalWins: 0, planeId: 'terrier' }
    );
    expect(heldVaultIntro.lines).toHaveLength(2);
    expect(heldVaultIntro.lines[1].speaker).toBe('barnaby');

    expect(
      hasMandatoryDefeatTag('boss_nyx_void', { playedBeats: [], totalWins: 0, planeId: 'terrier' })
    ).toBe(true);
    expect(
      hasMandatoryDefeatTag('boss_maw_leviathan', { playedBeats: ['S7'], totalWins: 2, planeId: 'terrier' })
    ).toBe(true);
    expect(
      hasMandatoryDefeatTag('boss_solarius_light', { playedBeats: ['S8'], totalWins: 3, planeId: 'terrier' })
    ).toBe(true);
    expect(
      hasMandatoryDefeatTag('boss_zeppelin', { playedBeats: ['S1'], totalWins: 1, planeId: 'terrier' })
    ).toBe(false);

    // Nyx post-S9 repeat defeat phrasing ("For four years I thought that was about the race.")
    const nyxPostS9 = voiceForStory(
      { id: 'test', priority: 'story', lines: [{ speaker: 'nyx_void', text: 'base' }] },
      'boss_nyx_void',
      'defeat_again',
      { playedBeats: ['S9'], totalWins: 4, planeId: 'terrier', bossKills: { boss_nyx_void: 2 } }
    );
    expect(nyxPostS9.lines.map((l) => l.text).join(' ')).toContain(
      'For four years I thought that was about the race.'
    );

    // Solarius & Charybdis repeat defeats have no stale Higher Crowns / shards text
    const solRepeat = getBossDefeatChatter('boss_solarius_light', ['boss_defeat_boss_solarius_light']).transmission;
    const mawRepeat = getBossDefeatChatter('boss_maw_leviathan', ['boss_defeat_boss_maw_leviathan']).transmission;
    expect(solRepeat.lines.map((l) => l.text).join(' ')).not.toMatch(/Higher Crowns|the seals/i);
    expect(mawRepeat.lines.map((l) => l.text).join(' ')).not.toMatch(/shards/i);
  });

  it('escalates repeat boss rematches cleanly across 4 tiers for all 9 bosses', () => {
    expect(resolveBossRematchTier('boss_zeppelin', [], { boss_zeppelin: 1 })).toBe('grudge');
    expect(resolveBossRematchTier('boss_zeppelin', ['S2'], { boss_zeppelin: 2 })).toBe('respect');
    expect(resolveBossRematchTier('boss_zeppelin', ['S7'], { boss_zeppelin: 2 })).toBe('lullaby');
    expect(resolveBossRematchTier('boss_zeppelin', ['S11'], { boss_zeppelin: 2 })).toBe('watch');

    for (const boss of BOSS_KINDS) {
      for (const tier of ['grudge', 'respect', 'lullaby', 'watch'] as const) {
        expect(BOSS_REMATCH_TIERS[boss][tier].intro.length).toBeGreaterThan(0);
        expect(BOSS_REMATCH_TIERS[boss][tier].defeat.length).toBeGreaterThan(0);
      }
    }
  });

  it('delivers Cold Open S0, all 9 Biome Arrival Dispatches, S2b Paid in Stamps, and guest handoffs', () => {
    expect(COLD_OPEN_SCENE.id).toBe('S0');
    expect(COLD_OPEN_SCENE.lines).toHaveLength(4);
    for (const boss of BOSS_KINDS) {
      const dispatch = getBiomeDispatch(boss);
      expect(dispatch.worldNote.length).toBeGreaterThan(10);
      for (const planeId of ALL_STARTER_PLANE_IDS) {
        expect(dispatch.pilotReactions[planeId].length).toBeGreaterThan(5);
      }
    }

    // S2b triggers after beating Ignis von Vulcan (before S6)
    const afterIgnis = makeMeta({
      totalRuns: 1,
      playedBeats: ['S1'],
      bossKills: { boss_ignis: 1 },
      lastLanding: {
        outcome: 'lost',
        planeId: 'terrier',
        act: 3,
        payout: [],
        total: 0,
        odileLine: '',
        scenePlayed: false,
      },
    });
    const due = getDueScene(afterIgnis);
    expect(due?.id).toBe('S2b');
    expect(due?.lines.map((l) => l.text).join(' ')).not.toMatch(S9_SPOILERS);

    // Guest-pilot handoff on S2 when Sgt. Bruiser landed the win
    const bruiserS2 = makeMeta({
      totalRuns: 2,
      totalWins: 1,
      playedBeats: ['S1'],
      lastLanding: {
        outcome: 'won',
        planeId: 'broadhead',
        act: 3,
        payout: [],
        total: 0,
        odileLine: '',
        scenePlayed: false,
      },
    });
    const s2Scene = getDueScene(bruiserS2);
    expect(s2Scene?.id).toBe('S2');
    expect(s2Scene?.lines[0].speaker).toBe('sgt_bruiser');

    // Logbook recalls S0 and S2b cleanly
    const logbook = getLogbook(makeMeta({ playedBeats: ['S0', 'S1', 'S2b'] }));
    expect(logbook.map((s) => s.id)).toEqual(['S0', 'S1', 'S2b']);
  });

  it('runs the Living Post with 18 cross-cast vignettes, guest visitors, and ambient remarks', () => {
    expect(POST_BANTER).toHaveLength(18);
    for (const entry of POST_BANTER) {
      expect(entry.scene.lines.length).toBeGreaterThanOrEqual(4);
      if (['banter_01', 'banter_02', 'banter_03', 'banter_04', 'banter_05', 'banter_06', 'banter_07', 'banter_08', 'banter_09', 'banter_10', 'banter_11', 'banter_12', 'banter_17', 'banter_18'].includes(entry.id)) {
        expect(entry.scene.lines.map((l) => l.text).join(' ')).not.toMatch(S9_SPOILERS);
      }
    }

    // Aldous Thrimble visits after Whiskers is beaten and departs once his vignette is seen
    const withAldous = makeMeta({ bossKills: { boss_zeppelin: 1 } });
    expect(getPresentPostCast(withAldous).some((m) => m.speakerId === 'aldous_thrimble')).toBe(true);
    const afterAldous = makeMeta({
      bossKills: { boss_zeppelin: 1 },
      seenBanterIds: ['banter_02'],
    });
    expect(getPresentPostCast(afterAldous).some((m) => m.speakerId === 'aldous_thrimble')).toBe(false);

    // Full Post cast after S11
    const fullPost = makeMeta({
      restoredPages: ['P08', 'P31', 'P33', 'P36'],
      playedBeats: ['S5', 'S8', 'S11'],
    });
    const ids = getPresentPostCast(fullPost).map((m) => m.speakerId);
    expect(ids).toContain('barnaby');
    expect(ids).toContain('sgt_bruiser');
    expect(ids).toContain('pippa_spark');
    expect(ids).toContain('dr_mottle');
    expect(ids).toContain('tilda_tock');
    expect(ids).toContain('rook_calloway');
    expect(ids).toContain('nyx_void');
    expect(ids).toContain('buster_hound');
    expect(getAmbientDeskRemark('barnaby', 0).length).toBeGreaterThan(5);
  });

  it('supports run-contextual Odile debriefs, dual-voiced Chart margin notes, hub flavour, and Flight Log flashbacks', () => {
    const baseFacts = {
      outcome: 'lost' as const,
      act: 2 as const,
      hullShare: 0,
      lostTo: 'boss_ignis' as const,
      lostToNewcomer: false,
      beatenThisRun: [] as const,
      now: 1000,
      planeId: 'terrier' as const,
    };
    const heartbreak = pickOdileLine(makeMeta({ totalRuns: 2, playedBeats: ['S1'] }), 0, {
      ...baseFacts,
      bossLowestHpPct: 0.08,
    });
    expect(heartbreak).toContain('So very close');

    const flawless = pickOdileLine(makeMeta({ totalRuns: 3, playedBeats: ['S1', 'S2'] }), 0, {
      ...baseFacts,
      outcome: 'won',
      lostTo: null,
      hullShare: 1,
      flawlessBossKind: 'boss_zeppelin',
    });
    expect(flawless).toContain('Not one scratch');

    const baronCracked = pickOdileLine(makeMeta({ totalRuns: 3, playedBeats: ['S1', 'S2'] }), 0, {
      ...baseFacts,
      outcome: 'lost',
      lostTo: null,
      baronCracked: true,
    });
    expect(baronCracked).toContain('Gilded Baron');

    const altitudeFirst = pickOdileLine(makeMeta({ totalRuns: 5, playedBeats: ['S1', 'S2'] }), 0, {
      ...baseFacts,
      outcome: 'lost',
      lostTo: null,
      ascension: 1,
      firstAltitudeLanding: true,
    });
    expect(altitudeFirst).toContain('Thinner air');

    // Every non-flight Chart page has either Buster's note or Odile's odileNote
    for (const page of CHART_PAGES) {
      if (!page.flight) {
        expect(Boolean(page.note || page.odileNote)).toBe(true);
      }
    }
    const p24 = CHART_PAGES.find((p) => p.id === 'P24');
    const p27 = CHART_PAGES.find((p) => p.id === 'P27');
    expect(p24?.note).toContain('N.');
    expect(p27?.note).toContain('N.');
    expect(CHART_PAGES.find((p) => p.id === 'T1a')?.gate?.text).toBe('Ignis von Vulcan is beaten');

    // Bazaar never calls guest pilots "pup"
    for (const guest of ['broadhead', 'swift', 'moth', 'dachshund'] as const) {
      expect(getBaronGreeting(guest, 0)).not.toMatch(/\bpup\b/i);
      expect(getHangarBenchNote(guest, 2).length).toBeGreaterThan(10);
    }
    expect(getBaronRumor(['S11'])).toContain('Buster');

    // Flight Log stage flashbacks on C1, C3, C5, C7, C9, C12
    for (const id of ['C1', 'C3', 'C5', 'C7', 'C9', 'C12'] as const) {
      expect(FLIGHT_LOGS[id].fights.some((f) => (f.radio?.length ?? 0) > 0)).toBe(true);
    }

    // First Sky Event & Altitude 1+ world chatter
    expect(buildFirstSkyEventChatter('terrier').lines).toHaveLength(1);
    expect(buildFirstAltitudeChatter('swift').lines).toHaveLength(1);
  });

  it('forward-migrates legacy v2/v3 saves with safe narrative defaults without losing progress', () => {
    const legacy = {
      version: 3,
      postmarks: 42,
      totalRuns: 9,
      totalWins: 2,
      restoredPages: ['P02', 'P08'],
      playedBeats: ['S1', 'S2'],
      bossKills: { boss_zeppelin: 3, boss_ignis: 2 },
    };
    const migrated = migrateMetaSave(legacy);
    expect(migrated.postmarks).toBe(42);
    expect(migrated.restoredPages).toContain('P08');
    expect(migrated.seenBiomes).toEqual([]);
    expect(migrated.seenBanterIds).toEqual([]);
    expect(migrated.seenRelicLoreBadge).toBe(false);
    expect(migrated.seenWorldChatter).toEqual([]);
  });

  it('keeps the 1920/1928 timeline airtight, wires story illustrations & Nyx moods, and archives Boss Wires', () => {
    // Timeline canon: Buster vanished 12 years ago ('20); Nyx took charts 4 years ago ('28)
    const s0Text = COLD_OPEN_SCENE.lines.map((l) => l.text).join(' ');
    expect(s0Text).toContain('Twelve years since Uncle Buster');
    expect(s0Text).toContain('Four years since Nyx');
    expect(COLD_OPEN_SCENE.lines[0].picture).toBe('compass_dusk');

    const banter01 = POST_BANTER.find((b) => b.id === 'banter_01');
    expect(banter01?.scene.lines.map((l) => l.text).join(' ')).toContain("'20");

    // banter_12 must not duplicate Dr. Mottle's mottle_four confession about dissolving four relics
    const banter12 = POST_BANTER.find((b) => b.id === 'banter_12');
    const banter12Text = banter12?.scene.lines.map((l) => l.text).join(' ') ?? '';
    expect(banter12Text).not.toMatch(/dissolved all four/i);
    expect(banter12?.scene.lines.some((l) => l.soundCue === 'compass_hum')).toBe(true);

    // S7 & S9 painted vignettes + compass hum cues
    const s7 = MAIN_SCENES.S7(makeMeta({ playedBeats: ['S5'] }));
    expect(s7.lines.some((l) => l.picture === 'cellar_letters')).toBe(true);
    expect(s7.lines.some((l) => l.soundCue === 'compass_hum')).toBe(true);

    const s9 = MAIN_SCENES.S9(makeMeta());
    expect(s9.lines.some((l) => l.picture === 'square_hole')).toBe(true);
    expect(s9.lines.some((l) => l.soundCue === 'compass_hum')).toBe(true);

    // Nyx intense portrait resolves for fierce & alert moods
    const nyxNeutral = resolveSpeakerPortraitUrl('nyx_void', 'neutral');
    const nyxFierce = resolveSpeakerPortraitUrl('nyx_void', 'fierce');
    const nyxAlert = resolveSpeakerPortraitUrl('nyx_void', 'alert');
    expect(nyxFierce).toBeTruthy();
    expect(nyxFierce).not.toBe(nyxNeutral);
    expect(nyxAlert).toBe(nyxFierce);

    // Logbook Boss Wires archive builds replayable scenes per pilot × boss
    const zeppIds = getBossStoryIds('boss_zeppelin');
    const arachneIds = getBossStoryIds('boss_arachne');
    const wires = getSeenBossWireEntries([
      zeppIds.introStoryId,
      zeppIds.defeatStoryId,
      `swift:${arachneIds.introStoryId}`,
    ]);
    expect(wires).toHaveLength(2);
    expect(wires[0].bossKind).toBe('boss_zeppelin');
    expect(wires[0].hasDefeat).toBe(true);
    expect(wires[0].scene.lines.length).toBeGreaterThan(4);
    expect(wires[1].bossKind).toBe('boss_arachne');
    expect(wires[1].pilotName).toBe('Pippa Spark');
    expect(wires[1].hasDefeat).toBe(false);
    expect(wires[1].scene.lines).toHaveLength(4);
  });

  it("lets Tilda join after Timed Fuses and Snares, and tells her story without giving anything away", () => {
    const page = CHART_PAGES.find((p) => p.id === 'P36')!;
    const flown = { totalRuns: 7, totalWins: 1, postmarks: 50 };
    expect(getPageStatus(page, makeMeta({ ...flown, restoredPages: ['P02'] })).state).not.toBe('open');
    expect(getPageStatus(page, makeMeta({ ...flown, restoredPages: ['P02', 'P09'] })).state).toBe('open');

    const textOf = (playedBeats: string[]) =>
      getJoinScene('dachshund', makeMeta({ playedBeats }))!.lines.map((l) => l.text).join(' ');
    // Whose spring it was, and that he still needs it, is for S6 to say.
    expect(textOf(['S1', 'S2'])).not.toMatch(S9_SPOILERS);
    expect(textOf(['S1', 'S2'])).not.toMatch(/Buster|Treasury/);
    expect(textOf(['S6'])).toContain('Treasury');
    expect(textOf(['S6'])).not.toMatch(S9_SPOILERS);
    expect(textOf(['S11'])).toContain('hear it run');

    const landing = { planeId: 'dachshund' as const, outcome: 'lost' as const };
    const arcAfter = (playedBeats: string[], landings = 0) =>
      getDueArc(
        makeMeta({
          playedBeats,
          landingsByPlane: { dachshund: landings },
          lastLanding: landing as MetaSaveState['lastLanding'],
        })
      )?.id;
    expect(arcAfter(['S1'])).toBeUndefined();
    expect(arcAfter(['S1'], 5)).toBe('tilda_wait');
    expect(arcAfter(['S7', 'tilda_wait'])).toBe('tilda_beat');
    expect(arcAfter(['S7', 'S11', 'tilda_wait'])).toBe('tilda_spring');
  });
});
