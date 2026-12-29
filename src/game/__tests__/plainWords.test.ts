import { describe, expect, it } from 'vitest';
import { STARTER_PLANES } from '../airframes/starterPlanes';
import { FLIGHT_LOGS } from '../challenges/flightLogs';
import { GLOSSARY } from '../glossary';
import { CHART_PAGES } from '../meta/chartPages';
import { MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { RELIC_CATALOG } from '../relics/relicCatalog';
import { AIRSPACE_FRONT_SPECS, SKIRMISH_INTEL_SPECS } from '../runMap/routeFeatures';
import { getBiomeDispatch } from '../story/biomeDispatches';
import { BOSS_REMATCH_TIERS, PILOT_BOSS_MEETINGS } from '../story/bossMeetings';
import { POST_BANTER } from '../story/postBanter';
import { RELIC_LORE } from '../story/relicLore';
import type { BossKindId } from '../types';
import { AIRFRAME_RETROFITS } from '../upgrades/airframeRetrofits';
import { ALL_FIELD_TUNE_UPS } from '../upgrades/fieldTuneUps';
import { WAVE_MODIFIERS } from '../waveModifiers';

/** Words most players would have to look up (docs/UI_UX_RULES.md, rule 10). */
const TOO_TECHNICAL =
  /\b(bank(s|ed|ing)? (away|left|right|hard|angle)|banking|bank-angle|cowlings?|ailerons?|rudders?|struts?|fuselage|magnetos?|yaw|thermals|laterally|sightline|ICD|DPS|payloads?)\b/i;

const TEXTS: Record<string, unknown> = {
  relics: RELIC_CATALOG,
  relicLore: RELIC_LORE,
  modules: MODULE_BLUEPRINTS,
  tuneUps: ALL_FIELD_TUNE_UPS,
  refits: AIRFRAME_RETROFITS,
  glossary: GLOSSARY,
  skyEvents: WAVE_MODIFIERS,
  routes: [AIRSPACE_FRONT_SPECS, SKIRMISH_INTEL_SPECS],
  planes: STARTER_PLANES,
  chartPages: CHART_PAGES,
  flightLogs: FLIGHT_LOGS,
  bossMeetings: [PILOT_BOSS_MEETINGS, BOSS_REMATCH_TIERS],
  areaIntros: (Object.keys(PILOT_BOSS_MEETINGS) as BossKindId[]).map(getBiomeDispatch),
  banter: POST_BANTER,
};

/** Every sentence or name in a catalog. Ids are not read by anyone. */
function getStrings(value: unknown): string[] {
  if (typeof value === 'string') return /^[a-z0-9_]+$/.test(value) ? [] : [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(getStrings);
}

describe('player-facing text uses plain words', () => {
  it.each(Object.entries(TEXTS))('%s', (_, catalog) => {
    const strings = getStrings(catalog);
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.filter((s) => TOO_TECHNICAL.test(s))).toEqual([]);
  });

  it('allows the flying words everyone knows', () => {
    for (const ok of ['Take off', 'Launch Sortie', 'Cast off', 'the river bank', '+20% velocity', 'Barrel-Roll']) {
      expect(ok).not.toMatch(TOO_TECHNICAL);
    }
    expect('until you bank away').toMatch(TOO_TECHNICAL);
  });
});
