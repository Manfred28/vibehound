/**
 * Zero-cost client-side image decode cache.
 *
 * Keeping strong references to decoded `HTMLImageElement` instances prevents the
 * browser from evicting and asynchronously re-decoding UI portraits, backdrops,
 * and scene paintings whenever React mounts or switches screens.
 */
import sunlitSkyUrl from '../assets/images/arena_eternal_light_cathedral_v2_1797244663388.jpg';
import duskSkyUrl from '../assets/images/bg_act1_twilight_1797346950941.jpg';
import chartCloudlineUrl from '../assets/images/chart_sheet_cloudline_1798544004850.jpg';
import chartLedgerUrl from '../assets/images/chart_sheet_flight_ledger_1798544010106.jpg';
import chartFoundryUrl from '../assets/images/chart_sheet_foundry_sanctum_1798544007933.jpg';
import chartSilkShaftsUrl from '../assets/images/chart_sheet_silk_shafts_1798544004966.jpg';
import chartCrownUrl from '../assets/images/chart_sheet_the_crown_1798544008533.jpg';
import chartDeepUrl from '../assets/images/chart_sheet_the_deep_1798544007526.jpg';
import chartRollUrl from '../assets/images/post_chart_unrolling_1798241410396.jpg';
import deskUrl from '../assets/images/post_desk_backdrop_1798241410391.jpg';
import cellarLettersUrl from '../assets/images/scene_cellar_letters_1798450134055.jpg';
import compassDuskUrl from '../assets/images/scene_compass_dusk_1798450131100.jpg';
import squareHoleUrl from '../assets/images/scene_compass_square_hole_1798450135812.jpg';
import kitchenUrl from '../assets/images/scene_ending_kitchen_1798450132951.jpg';
import platformUrl from '../assets/images/scene_ending_platform_1798450128646.jpg';
import aerodromeHangarBg from '../assets/images/ui_bg_aerodrome_hangar_1798115713764.jpg';
import { PILOT_PORTRAIT_BY_PLANE, PLANE_SPRITE_BY_PLANE } from '../components/TactileChrome';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import { preloadChromaCutout } from '../hooks/useChromaCutout';

const decodedImageCache = new Map<string, HTMLImageElement>();
let warmed = false;

/** Preloads and decodes an image URL, keeping the decoded bitmap warm in memory. */
export function preloadImage(url: string): void {
  if (!url || typeof Image === 'undefined') return;
  if (decodedImageCache.has(url)) return;
  const img = new Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  decodedImageCache.set(url, img);
  img.src = url;
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {
      // Ignore decode failures for broken or aborted images.
    });
  }
}

export function preloadImages(urls: readonly string[]): void {
  for (const url of urls) preloadImage(url);
}

/**
 * Lazily warms all recurring UI backdrops, portraits, story pictures, and cutout planes
 * during browser idle time so screen transitions and dialogue lines paint with zero flicker.
 */
export function warmUiImageCache(): void {
  if (warmed || typeof window === 'undefined') return;
  warmed = true;

  const immediateUrls: string[] = [
    deskUrl,
    chartCloudlineUrl,
    chartLedgerUrl,
    chartRollUrl,
    aerodromeHangarBg,
    ...Object.values(PILOT_PORTRAIT_BY_PLANE),
  ];

  const speakerUrls: string[] = [];
  for (const speaker of Object.values(RADIO_SPEAKERS)) {
    if (speaker.portraitUrl) speakerUrls.push(speaker.portraitUrl);
    if (speaker.expressionPortraits) {
      for (const exprUrl of Object.values(speaker.expressionPortraits)) {
        if (exprUrl) speakerUrls.push(exprUrl);
      }
    }
  }

  const secondaryUrls: string[] = [
    chartSilkShaftsUrl,
    chartFoundryUrl,
    chartDeepUrl,
    chartCrownUrl,
    duskSkyUrl,
    sunlitSkyUrl,
    platformUrl,
    kitchenUrl,
    compassDuskUrl,
    cellarLettersUrl,
    squareHoleUrl,
  ];

  const planeUrls = Object.values(PLANE_SPRITE_BY_PLANE);

  const scheduleIdle = (fn: () => void, fallbackMs: number) => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (typeof ric === 'function') {
      ric(fn);
    } else {
      window.setTimeout(fn, fallbackMs);
    }
  };

  scheduleIdle(() => {
    preloadImages(immediateUrls);
    scheduleIdle(() => {
      preloadImages(speakerUrls);
      for (const p of planeUrls) preloadChromaCutout(p);
      scheduleIdle(() => {
        preloadImages(secondaryUrls);
      }, 600);
    }, 250);
  }, 80);
}
