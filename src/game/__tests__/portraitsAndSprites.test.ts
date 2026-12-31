import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RADIO_SPEAKERS,
  RadioSpeakerId,
  resolveRadioPortraitMood,
  resolveSpeakerPortraitUrl,
} from '../radioChatter';
import {
  featherAlphaEdgesInPlace,
  findHorizontalSpriteSegments,
  getCombatSpriteAnimationManifestSummary,
} from '../sprites';

describe('Radio portraits & reactive expressions', () => {
  it('assigns every radio speaker a painted portrait file on disk or an SVG insignia crest', () => {
    const speakerIds = Object.keys(RADIO_SPEAKERS) as RadioSpeakerId[];
    expect(speakerIds.length).toBe(19);

    for (const id of speakerIds) {
      const profile = RADIO_SPEAKERS[id];
      if (!profile.portraitUrl) {
        // Faction issuers ship with crests until painted art exists (workshop D3.1).
        expect(profile.crestId, `Speaker ${id} needs a portrait or a crest`).toBeTruthy();
        continue;
      }
      expect(profile.portraitUrl).not.toMatch(/\/boss_/);
      expect(profile.portraitUrl).toMatch(/(portrait_|barnaby_pilot_portrait)/);

      const relPath = profile.portraitUrl.replace(/^\.\//, '');
      const fullPath = resolve(process.cwd(), relPath);
      expect(existsSync(fullPath), `Missing portrait file for ${id}: ${relPath}`).toBe(
        true
      );

      if (profile.expressionPortraits) {
        for (const [mood, url] of Object.entries(profile.expressionPortraits)) {
          if (!url) continue;
          const exprPath = resolve(process.cwd(), url.replace(/^\.\//, ''));
          expect(
            existsSync(exprPath),
            `Missing expression portrait for ${id}/${mood}: ${url}`
          ).toBe(true);
        }
      }
    }
  });

  it('gives the three faction issuers and Rook crest portraits', () => {
    expect(RADIO_SPEAKERS.odile_fairweather.crestId).toBe('post');
    expect(RADIO_SPEAKERS.aldous_thrimble.crestId).toBe('underwriters');
    expect(RADIO_SPEAKERS.vellum_pike.crestId).toBe('treasury');
    expect(RADIO_SPEAKERS.rook_calloway.crestId).toBe('rook');
    expect(resolveSpeakerPortraitUrl('rook_calloway', 'smug')).toContain('portrait_rook_calloway');
  });

  it('keeps one face for Barnaby in every mood and falls back cleanly for single-portrait speakers', () => {
    for (const mood of ['neutral', 'talking', 'proud', 'fierce', 'alert'] as const) {
      expect(resolveSpeakerPortraitUrl('barnaby', mood)).toBe(RADIO_SPEAKERS.barnaby.portraitUrl);
    }
    expect(resolveSpeakerPortraitUrl('solarius', 'fierce')).toBe(
      RADIO_SPEAKERS.solarius.portraitUrl
    );
  });

  it('derives appropriate reactive portrait moods from transmission context and speaker voice', () => {
    expect(
      resolveRadioPortraitMood('drop_chase_1', 'drop', {
        speaker: 'barnaby',
        text: 'Now that is a shiny hull plate!',
      })
    ).toBe('proud');

    expect(
      resolveRadioPortraitMood('boss_phase_boss_solarius_light_2', 'event', {
        speaker: 'solarius',
        text: 'Kneel before the choir!',
      })
    ).toBe('fierce');

    expect(
      resolveRadioPortraitMood('boss_phase_boss_zeppelin_2', 'event', {
        speaker: 'barnaby',
        text: 'Watch out, his prow vents are glowing!',
      })
    ).toBe('alert');

    expect(
      resolveRadioPortraitMood('bazaar_intro', 'event', {
        speaker: 'gilded_baron',
        text: 'Step right up, hound!',
      })
    ).toBe('smug');

    expect(
      resolveRadioPortraitMood('custom', 'story', {
        speaker: 'barnaby',
        text: 'Hold steady.',
        mood: 'fierce',
      })
    ).toBe('fierce');
  });
});

describe('Horizontal sprite sheet segment finder', () => {
  it('slices variable-width 3-frame sheets (e.g. wide center wings) without clipping', () => {
    // 300px wide sheet: Frame 0 = 10..69 (60px), Frame 1 = 90..219 (130px wide!), Frame 2 = 235..289 (55px)
    const cols = new Array<number>(300).fill(0);
    for (let x = 10; x <= 69; x += 1) cols[x] = 40;
    for (let x = 90; x <= 219; x += 1) cols[x] = 65;
    for (let x = 235; x <= 289; x += 1) cols[x] = 42;

    const segs = findHorizontalSpriteSegments(cols, 3);
    expect(segs).toEqual([
      { startX: 10, endX: 69 },
      { startX: 90, endX: 219 },
      { startX: 235, endX: 289 },
    ]);
  });

  it('bridges small detached muzzle-spark gaps inside a pose while keeping frames separate', () => {
    const cols = new Array<number>(300).fill(0);
    for (let x = 10; x <= 70; x += 1) cols[x] = 40;
    for (let x = 110; x <= 170; x += 1) cols[x] = 40;
    // Frame 2 with a 3px detached spark gap at 251..253
    for (let x = 210; x <= 250; x += 1) cols[x] = 45;
    for (let x = 254; x <= 265; x += 1) cols[x] = 12;

    const segs = findHorizontalSpriteSegments(cols, 3, 5);
    expect(segs).toEqual([
      { startX: 10, endX: 70 },
      { startX: 110, endX: 170 },
      { startX: 210, endX: 265 },
    ]);
  });

  it('tightens gap bridging so narrow 3px-10px gaps on wide sheets never collapse into even thirds', () => {
    // 900px wide sheet (default initialBridge = 11px) with narrow 4px and 8px gaps and asymmetric widths
    const cols = new Array<number>(900).fill(0);
    for (let x = 20; x <= 230; x += 1) cols[x] = 120;
    for (let x = 235; x <= 620; x += 1) cols[x] = 160; // 4px gap at 231..234
    for (let x = 629; x <= 880; x += 1) cols[x] = 110; // 8px gap at 621..628

    const segs = findHorizontalSpriteSegments(cols, 3);
    expect(segs).toEqual([
      { startX: 20, endX: 230 },
      { startX: 235, endX: 620 },
      { startX: 629, endX: 880 },
    ]);
  });

  it('splits touching frames along the lowest-density valley instead of clipping an even third', () => {
    const cols = new Array<number>(300).fill(0);
    for (let x = 10; x <= 289; x += 1) cols[x] = 80;
    // Narrow low-density valleys at x=85 and x=215 (asymmetric: 75px, 130px, 74px)
    cols[85] = 4;
    cols[215] = 6;

    const segs = findHorizontalSpriteSegments(cols, 3);
    expect(segs).toHaveLength(3);
    expect(segs[0].endX).toBe(84);
    expect(segs[1].startX).toBe(85);
    expect(segs[1].endX).toBe(214);
    expect(segs[2].startX).toBe(215);
  });
});

describe('Articulated sprite edge feathering', () => {
  it('preserves 100% interior opacity while smoothly feathering requested edges', () => {
    const w = 40;
    const h = 30;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      data[i * 4] = 200;
      data[i * 4 + 1] = 150;
      data[i * 4 + 2] = 100;
      data[i * 4 + 3] = 255;
    }

    featherAlphaEdgesInPlace(data, w, h, { left: 8, right: 8, top: 4, bottom: 4 });

    // Center interior pixel MUST stay completely opaque (the old destination-in bug wiped this to 0)
    const centerIdx = (15 * w + 20) * 4 + 3;
    expect(data[centerIdx]).toBe(255);

    // Edge pixels ramp smoothly toward transparency without zeroing interior
    const leftEdgeIdx = (15 * w + 0) * 4 + 3;
    const midLeftIdx = (15 * w + 4) * 4 + 3;
    const rightEdgeIdx = (15 * w + (w - 1)) * 4 + 3;
    const topEdgeIdx = (0 * w + 20) * 4 + 3;
    expect(data[leftEdgeIdx]).toBeGreaterThan(0);
    expect(data[leftEdgeIdx]).toBeLessThan(32);
    expect(data[midLeftIdx]).toBeGreaterThan(data[leftEdgeIdx]);
    expect(data[midLeftIdx]).toBeLessThan(255);
    expect(data[rightEdgeIdx]).toBe(data[leftEdgeIdx]);
    expect(data[topEdgeIdx]).toBeGreaterThan(0);
    expect(data[topEdgeIdx]).toBeLessThan(64);
  });
});

describe('Combat sprite animation coverage (100% roster)', () => {
  it('animates 100% of all 50 combat units with 8 verified in-sync 3-frame sheets on disk and 42 articulated units', () => {
    const summary = getCombatSpriteAnimationManifestSummary();
    // 50 units: 47 with the Clockwork Dachshund + 3 Rook Back Room cats (card_partner, card_bouncer, card_dealer).
    expect(summary.totalCombatUnits).toBe(50);
    expect(summary.animatedUnits).toBe(50);
    expect(summary.staticUnits).toEqual([]);
    expect(summary.handPaintedSheetUnits.length).toBe(8);
    expect(summary.articulatedOnlyUnits.length).toBe(42);
    expect(summary.articulatedOnlyUnits).toEqual(
      expect.arrayContaining([
        'treasure_cat',
        'vault_munchkin',
        'vault_persian',
        'vault_korat',
        'card_partner',
        'card_bouncer',
        'card_dealer',
      ])
    );

    const sheetKeys = summary.handPaintedSheetUnits.map((u) => u.key);
    expect(sheetKeys).toEqual(
      expect.arrayContaining([
        'tabby_scout',
        'boss_zeppelin',
        'boss_arachne',
        'boss_ignis',
        'boss_purrdition',
        'boss_rook',
        'boss_nyx_awakened',
        'boss_vault_king',
      ])
    );

    for (const { key, sheetSrc } of summary.handPaintedSheetUnits) {
      const relPath = sheetSrc.replace(/^\.\//, '');
      const fullPath = resolve(process.cwd(), relPath);
      expect(existsSync(fullPath), `Missing sprite sheet for ${key}: ${relPath}`).toBe(
        true
      );
    }
  });
});
