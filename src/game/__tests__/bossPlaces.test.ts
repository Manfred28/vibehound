import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { BIOME_ACT_REGISTRY, getBossPlace, getFightPlace, type BiomeActConfig } from '../biomes';
import { startFlight, takeOff } from '../challenges/flight';
import { FLIGHT_LOGS, type FlightLogId } from '../challenges/flightLogs';
import { WinghoundEngine } from '../engine';
import { ACT_BOSS_POOLS, generateRunMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import { BIOME_BACKGROUND_URLS } from '../sprites';
import type { ActMap, BossKindId, RunMapNode } from '../types';

const PLACES: Record<BossKindId, BiomeActConfig['id']> = {
  boss_zeppelin: 'twilight_airspace',
  boss_rook: 'the_back_room',
  boss_arachne: 'cinder_caverns',
  boss_ignis: 'molten_core',
  boss_purrdition: 'ashen_sanctum',
  boss_vault_king: 'the_treasury',
  boss_nyx_void: 'endless_dark',
  boss_maw_leviathan: 'final_maw',
  boss_solarius_light: 'eternal_light',
};
const FIGHTS: RunMapNode['type'][] = ['skirmish', 'elite', 'sky_event', 'boss'];

describe('the place a fight is flown in', () => {
  it('gives every fight of an act the place of its boss, each with its own painted backdrop', () => {
    const seenPlaces = new Set<string>();
    for (const act of [1, 2, 3] as const) {
      for (const boss of ACT_BOSS_POOLS[act]) {
        const actMap: ActMap = { ...generateRunMap(7).acts[act - 1], bossKind: boss.kind };
        const place = getBossPlace(boss.kind);
        expect(place.id, boss.kind).toBe(PLACES[boss.kind]);
        expect(seenPlaces.has(place.id), `duplicate place for ${boss.kind}`).toBe(false);
        seenPlaces.add(place.id);
        const bgUrl = BIOME_BACKGROUND_URLS[place.id];
        expect(existsSync(resolve(process.cwd(), bgUrl.replace(/^\.\//, ''))), bgUrl).toBe(true);
        for (const type of FIGHTS) {
          const enc = buildCombatEncounter(actMap, { ...actMap.nodes[0], type }, 0);
          expect(getFightPlace(enc).id, `${boss.kind} ${type}`).toBe(PLACES[boss.kind]);
        }
      }
    }
  });

  it('is what the engine draws, boss by boss in one log', () => {
    installHeadlessBrowserGlobals();
    const engine = new WinghoundEngine(createHeadlessCanvas(), {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });
    const seen = new Set<string>();
    FLIGHT_LOGS.C12.fights.forEach((fight, i) => {
      const next = takeOff({ ...startFlight('C12'), fight: i });
      engine.startEncounter(next!.encounter);
      const drawn = (engine as unknown as { rt: { biome: BiomeActConfig } }).rt.biome.id;
      expect(drawn, fight.name).toBe(PLACES[fight.boss!.kind]);
      seen.add(drawn);
    });
    expect(seen.size).toBeGreaterThan(1);
  });

  it('leaves log fights without a boss in the sky they had', () => {
    const skies = Object.values(BIOME_ACT_REGISTRY);
    const old = ['twilight_airspace', 'cinder_caverns', 'molten_core', 'eternal_light'];
    for (const id of Object.keys(FLIGHT_LOGS) as FlightLogId[]) {
      for (const fight of FLIGHT_LOGS[id].fights.filter((f) => !f.boss)) {
        const place = getFightPlace({ biomeAct: fight.biome ?? 1 });
        expect(skies).toContain(place);
        expect(place.id, `${id} ${fight.name}`).toBe(old[(fight.biome ?? 1) - 1]);
      }
    }
  });
});
