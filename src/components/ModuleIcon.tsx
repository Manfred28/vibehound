/** One bespoke 1930s painted-enamel & brass emblem per ordnance module. Relic medallions live in RelicIcon.tsx. */
import type { ReactNode } from 'react';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { ModuleArchetypeId } from '../game/types';

const INK = '#1A0F06';
const IVORY = '#FFF7DF';
const BRASS = '#E5B45B';
const BRASS_DARK = '#8C5819';

/** Filled enamel shape with crisp dark ink contour. */
const f = (d: string, opacity = 1) => (
  <path
    d={d}
    fill="currentColor"
    fillOpacity={opacity}
    stroke={INK}
    strokeWidth="1.15"
    strokeLinejoin="round"
  />
);

/** Brass collar, fitting, or clasp with dark ink contour. */
const brass = (d: string) => (
  <path d={d} fill={BRASS} stroke={INK} strokeWidth="1.05" strokeLinejoin="round" />
);

/** Open enamel bar with dark ink backing stroke so thin strokes read crisply at every size. */
const l = (d: string, width = 2.2) => (
  <>
    <path
      d={d}
      fill="none"
      stroke={INK}
      strokeWidth={width + 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </>
);

/** Delicate ivory specular glint stroke (no ink outline). */
const hi = (d: string, width = 1, opacity = 0.78) => (
  <path
    d={d}
    fill="none"
    stroke={IVORY}
    strokeOpacity={opacity}
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

/** Dark recessed inner detail or ink seam. */
const seam = (d: string, width = 1.1) => (
  <path
    d={d}
    fill="none"
    stroke={INK}
    strokeOpacity="0.82"
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

const dot = (cx: number, cy: number, r: number, opacity = 1) => (
  <>
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill="currentColor"
      fillOpacity={opacity}
      stroke={INK}
      strokeWidth="1.1"
    />
    {r >= 1.9 && (
      <circle cx={cx - r * 0.28} cy={cy - r * 0.28} r={Math.max(0.55, r * 0.28)} fill={IVORY} fillOpacity="0.72" />
    )}
  </>
);

const rivet = (cx: number, cy: number, r = 1.3) => (
  <circle cx={cx} cy={cy} r={r} fill={BRASS} stroke={INK} strokeWidth="0.9" />
);

const ring = (cx: number, cy: number, r: number, width = 2) => (
  <>
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={INK} strokeWidth={width + 1.8} />
    <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth={width} />
  </>
);

const BOLT = 'M14 2L5 13.5H11L9 22L19 9.5H12.5Z';
const DROP = 'M12 2C16 8 19 11 19 15A7 7 0 0 1 5 15C5 11 8 8 12 2Z';
const FLAME =
  'M12 2C13 7 19 9 19 15A7 7 0 0 1 5 15C5 12 7 11 8 8C9 10 10 10 10.5 10C10 7 10.5 4 12 2Z';
const WASP = 'M4 12C7 8 12 8 15 9L20 12L15 15C12 16 7 16 4 12Z';

const MODULE_ART: Record<ModuleArchetypeId, ReactNode> = {
  // Projectiles
  rivet_bolt: (
    <>
      {f('M8 9H17C20 9 22 10.8 22 12C22 13.2 20 15 17 15H8Z')}
      {brass('M3 6.5H8.5V17.5H3Z')}
      {seam('M5.5 9V15')}
      {hi('M10.5 10.8H17.5', 1.1)}
      {hi('M4.2 8.2V12', 0.9)}
    </>
  ),
  flak_canister: (
    <>
      {brass('M2 8.5L9.5 9.8V14.2L2 15.5Z')}
      {hi('M3.8 10.5L8 11', 0.9)}
      {dot(16.8, 5.2, 2.3)}
      {dot(20.4, 11.2, 2.4)}
      {dot(16.8, 17.8, 2.3)}
      {dot(13, 11.8, 2.1)}
    </>
  ),
  arc_spark: (
    <>
      {l('M4 6L7 8M20 16L17 14M18 4L16.5 6.5', 1.4)}
      {f(BOLT)}
      {hi('M13.2 4.8L8.2 12.2H12L11 17.5', 1.1, 0.85)}
    </>
  ),
  homing_wasp: (
    <>
      {f('M9 9C7 4 11 2 13 8Z', 0.72)}
      {f('M9 15C7 20 11 22 13 16Z', 0.72)}
      {f(WASP)}
      {seam('M8.5 9.5V14.5M11.8 9.2V14.8', 1.5)}
      {hi('M14.5 10.8L17.6 11.8', 0.95)}
    </>
  ),
  incendiary_flare: (
    <>
      {f(FLAME)}
      <path
        d="M12 11.5C14.2 13.8 15.2 15 15.2 17A3.2 3.2 0 0 1 8.8 17C8.8 15 10.6 13.8 12 11.5Z"
        fill={IVORY}
        stroke={INK}
        strokeWidth="0.7"
      />
      {hi('M11.5 6.2C11.4 7.5 11.8 8.8 12.3 9.5', 0.95)}
    </>
  ),
  napalm_canister: (
    <>
      {f('M12 1C15 3.5 16.5 5.8 15 9.5H9C7.5 6.5 10.8 4.2 12 1Z', 0.85)}
      {hi('M12 4.4V7.6', 1.1)}
      {f('M7 10H17V21C17 22 16 23 15 23H9C8 23 7 22 7 21Z')}
      {brass('M6.5 12.5H17.5V15H6.5ZM6.5 18.2H17.5V20.5H6.5Z')}
      {hi('M9 11V21.5', 0.95, 0.55)}
    </>
  ),
  sawtooth_disc: (
    <>
      {f(
        'M12 1L14 5L18.5 3L18 8L23 9L20 12.5L23 16L18 17L18 21.5L14 19.5L12 23L9.5 19.5L5 21L5.5 16.5L1 15L4 12L1 8.5L6 7.5L5.5 3L10 5Z'
      )}
      <circle cx="12" cy="12" r="4.6" fill={BRASS} stroke={INK} strokeWidth="1" />
      <circle cx="12" cy="12" r="2.2" fill={INK} />
      {hi('M9.4 9.6A3.6 3.6 0 0 1 13.8 8.8', 0.95)}
    </>
  ),
  rail_slug: (
    <>
      {l('M1.5 12H5.5M2.5 8.2H10.5M2.5 15.8H10.5', 1.5)}
      {f('M7 9.5H16.2L23 12L16.2 14.5H7Z')}
      {brass('M7 9.5H10.5V14.5H7Z')}
      {hi('M11.5 11.1H18.5', 1)}
    </>
  ),
  brass_nova: (
    <>
      {l(
        'M12 2V7M12 17V22M3.3 7L7.7 9.5M16.3 14.5L20.7 17M3.3 17L7.7 14.5M16.3 9.5L20.7 7',
        2.4
      )}
      {dot(12, 12, 4.2)}
      <circle cx="12" cy="12" r="1.8" fill={IVORY} />
    </>
  ),
  prism_beam: (
    <>
      {l('M10 11.5L22.5 5.5', 1.9)}
      {l('M11 12.8L23 12', 1.9)}
      {l('M11.5 14L22.5 18.5', 1.9)}
      {f('M9 3.5L16.2 18.5H1.8Z', 0.78)}
      {hi('M8.8 6.5L5 15.5', 1.05, 0.85)}
    </>
  ),
  clockwork_mine: (
    <>
      {l('M12 2V22M2 12H22M5 5L19 19M19 5L5 19', 1.9)}
      {dot(12, 12, 6.5)}
      <circle cx="12" cy="12" r="3.4" fill={BRASS_DARK} stroke={INK} strokeWidth="0.9" />
      <circle cx="12" cy="12" r="1.9" fill="#FF5A5F" stroke={INK} strokeWidth="0.7" />
      <circle cx="11.3" cy="11.3" r="0.65" fill={IVORY} />
    </>
  ),
  gravity_vortex: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.16" />
      {l(
        'M12 12C12 10 15 10 15 12.5C15 16 9 16.5 8 12.5C7 7 15 4 19 9C23 16 16 22 9 20.5C4 19 2 14 3 9',
        2.3
      )}
      {hi('M10.2 6.8C13.5 5.7 16.8 6.8 18.4 9.2', 0.9, 0.7)}
      <circle cx="12" cy="12" r="2.3" fill={INK} stroke={IVORY} strokeWidth="0.85" />
    </>
  ),
  siren_torpedo: (
    <>
      {brass('M8.5 2.5H15.5V6H8.5Z')}
      {f('M8 6L3.5 3V9.5L8 11.2ZM16 6L20.5 3V9.5L16 11.2Z', 0.8)}
      {f('M8 6H16V15C16 19 13.5 21 12 22C10.5 21 8 19 8 15Z')}
      {seam('M8.5 11.5H15.5', 1)}
      {hi('M10.2 8V16.5', 1.1)}
    </>
  ),
  chaff_canister: (
    <>
      {f('M2.5 13L9.8 9.8L12.4 16.8L5 20Z')}
      {brass('M8.4 10.4L10.2 9.6L12.7 16.6L10.9 17.4Z')}
      {l('M13.5 8L15.6 4.2M16 11.2L21 8.4M15.2 15.2L20.5 17.2', 1.8)}
      <circle cx="18.6" cy="3.8" r="1.15" fill={IVORY} stroke={INK} strokeWidth="0.7" />
      <circle cx="21.5" cy="12.6" r="1.15" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </>
  ),
  ball_lightning: (
    <>
      {l('M2.5 8L5.8 9.2M21.5 16L18.2 14.8M6.8 21.2L8.4 18M17.2 2.8L15.6 6', 1.8)}
      {dot(12, 12, 6.4, 0.72)}
      <path
        d="M12.5 6.4L9.4 11.8H13.4L11.2 17.6"
        fill="none"
        stroke={IVORY}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  hoarfrost_needle: (
    <>
      {l('M5 7L9 9M19 7L15 9M5 15L10 13M19 15L14 13', 1.6)}
      {f('M12 1.2L15.2 9L12 22.8L8.8 9Z')}
      {hi('M12 3.8V16', 1.05, 0.88)}
    </>
  ),
  cryo_spire: (
    <>
      {l('M3 6.2L6.2 9M21 6.2L17.8 9M2 14H6M22 14H18', 1.6)}
      {f('M12 2L16.2 8.2L14.6 19.5H9.4L7.8 8.2Z')}
      {brass('M4 19.5H20V22H4Z')}
      {hi('M11.6 4.8L10.4 14.5', 1.05, 0.85)}
    </>
  ),
  glacial_pincer: (
    <>
      {f('M11.2 2.8C2.2 6 2.2 18 11.2 21.2C7.2 15 7.2 9 11.2 2.8Z')}
      {f('M12.8 2.8C21.8 6 21.8 18 12.8 21.2C16.8 15 16.8 9 12.8 2.8Z')}
      {hi('M6.8 8.2C5.4 10.6 5.4 13.4 6.8 15.8', 1)}
      {hi('M17.2 8.2C18.6 10.6 18.6 13.4 17.2 15.8', 1)}
    </>
  ),
  vitriol_ampoule: (
    <>
      {f('M9 2.5H15V8L20 18C21 20.8 19 22 17 22H7C5 22 3 20.8 4 18L9 8Z', 0.45)}
      {f('M6.3 13.6H17.7L20 18.4C20.8 20.8 19 22 17 22H7C5 22 3.2 20.8 4 18.4Z')}
      {brass('M8 2H16V4.6H8Z')}
      {hi('M7.4 16.2L6.2 19.2', 1.1)}
      <circle cx="14.5" cy="17.6" r="1.1" fill={IVORY} fillOpacity="0.8" />
    </>
  ),
  blight_wasp: (
    <>
      {f('M9 9C7 4 11 2 13 8Z', 0.72)}
      {f(WASP)}
      {seam('M9 9.5V14.5M12 9.2V14.8', 1.4)}
      {dot(5.2, 19, 1.9)}
      {dot(10.2, 20.8, 1.5)}
      {dot(2.6, 15.6, 1.3)}
    </>
  ),
  big_mine: (
    <>
      {l('M12 1.2V22.8M1.2 12H22.8M4.2 4.2L19.8 19.8M19.8 4.2L4.2 19.8', 2)}
      {dot(12, 12, 7.6)}
      <circle cx="12" cy="12" r="4.5" fill={BRASS} stroke={INK} strokeWidth="1.1" />
      <circle cx="12" cy="12" r="2" fill="#EF4444" stroke={INK} strokeWidth="0.7" />
      <circle cx="11.2" cy="11.2" r="0.65" fill={IVORY} />
    </>
  ),
  queen_wasp: (
    <>
      {f('M9 9C6 3 11 1.5 14 8Z', 0.75)}
      {f('M9 15C6 21 11 22.5 14 16Z', 0.75)}
      {f(WASP)}
      {seam('M8.5 9.5V14.5M11.8 9.2V14.8', 1.5)}
      {brass('M9.4 4.8L11 2.2L12.5 3.8L14 2.2L15.4 4.8L14.4 6.6H10.4Z')}
    </>
  ),
  // Modifiers
  heavy_brass: (
    <>
      {ring(12, 6, 3.1, 1.9)}
      {f('M4 21L7 9H17L20 21Z')}
      {brass('M6.4 10.2H17.6V12.8H6.4Z')}
      {hi('M8.5 14.5L7.6 19', 1.1)}
    </>
  ),
  rapid_breech: (
    <>
      {l('M3.5 5.5L9.5 12L3.5 18.5', 2.4)}
      {l('M9.5 5.5L15.5 12L9.5 18.5', 2.4)}
      {l('M15.5 5.5L21.5 12L15.5 18.5', 2.4)}
      {hi('M16.2 6.8L20.5 11.6', 0.95)}
    </>
  ),
  deadeye_lens: (
    <>
      <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.16" />
      {ring(12, 12, 8, 2)}
      {l('M12 1.2V7M12 17V22.8M1.2 12H7M17 12H22.8', 1.8)}
      {dot(12, 12, 2.2)}
      {hi('M7.4 7.4A6.2 6.2 0 0 1 11.2 5.9', 1)}
    </>
  ),
  pierce_choke: (
    <>
      {l('M8.8 3V8M8.8 16V21M13.8 3V8M13.8 16V21', 2.3)}
      {l('M1.5 12H16.5', 2.3)}
      {f('M15.8 7.2L23 12L15.8 16.8Z')}
      {hi('M17 10.4L20.5 12', 0.95)}
    </>
  ),
  ricochet_fins: (
    <>
      {brass('M1.5 20H22.5V22.2H1.5Z')}
      {l('M2.5 5L10 17.5L16 7L21.5 15.5', 2.3)}
      {l('M21.8 10.5V15.8H16.6', 2)}
      <circle cx="10" cy="17.5" r="1.5" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </>
  ),
  homing_vane: (
    <>
      {l('M3.2 20.8C3.2 11 9.2 7 16.8 7', 2.3)}
      {f('M15 2.2L23 7L15 11.8Z')}
      {ring(6.2, 5.4, 2.6, 1.5)}
      <circle cx="6.2" cy="5.4" r="0.9" fill={IVORY} />
    </>
  ),
  thermal_overpressure: (
    <>
      {f(FLAME, 0.72)}
      {l('M12 20V11.2M8.2 14.8L12 10.8L15.8 14.8', 2)}
      {hi('M12 12.2V17.5', 0.95)}
    </>
  ),
  armor_shredder: (
    <>
      {f('M12 2L20 5.2V12C20 17 16 20 12 22C8 20 4 17 4 12V5.2Z', 0.75)}
      {brass('M12 2L20 5.2V7.2L12 4.2L4 7.2V5.2Z')}
      {l('M8.5 5.8L11.5 11.2L8.8 13.2L12.5 19.6M15.4 6.2L13.6 9.8', 1.8)}
    </>
  ),
  voltaic_choke: (
    <>
      <circle cx="12" cy="12" r="9.4" fill="currentColor" fillOpacity="0.16" />
      {ring(12, 12, 9.4, 2)}
      {f('M13.2 4.8L7.5 13H11.5L10 19.2L16.5 11H12.5Z')}
      {hi('M12.4 7L9.5 12H12.2', 0.95)}
    </>
  ),
  cryo_choke: (
    <>
      {l(
        'M12 2V22M3.3 7L20.7 17M20.7 7L3.3 17M9 3.6L12 6.2L15 3.6M9 20.4L12 17.8L15 20.4',
        1.9
      )}
      <circle cx="12" cy="12" r="2.6" fill={IVORY} stroke={INK} strokeWidth="0.9" />
    </>
  ),
  alkahest_catalyst: (
    <>
      {f(DROP, 0.8)}
      {hi('M9.2 12.2C8.6 13.8 8.8 15.6 9.8 16.8', 1)}
      {l('M12 10.2V17.8M8.2 14H15.8', 2)}
    </>
  ),
  orbit_gimbal: (
    <>
      {l('M3 14C1 6 12 1.2 19 6M21 10C23 18 12 22.8 5 18', 2)}
      {dot(12, 12, 3.6)}
      {dot(20, 8, 2.4)}
      {dot(4, 16, 2.4)}
    </>
  ),
  boomerang_vane: (
    <>
      {f('M3 3C13 3 21 11 21 21L15.8 21C14.8 14 10 9.2 3 8.2Z')}
      {hi('M6.5 5.6C12.2 6.6 16.8 11.2 18.2 17.5', 1.05)}
      {l('M4 13.2V20H10.8M4 20L10 14', 1.9)}
    </>
  ),
  counterweight: (
    <>
      {l('M3 11.8H21M12 11.8V21M8 21H16', 2)}
      {f('M2 11.8L5 18.2H8.5L5.5 11.8Z')}
      {brass('M14.8 5.5H22V11.8H14.8Z')}
      {rivet(12, 11.8, 1.5)}
    </>
  ),
  y_pipe: (
    <>
      {l('M3 12H11L19 5M11 12L19 19', 2.6)}
      {rivet(11, 12, 1.7)}
      {dot(19, 5, 2.3)}
      {dot(19, 19, 2.3)}
      {dot(3, 12, 2.1)}
    </>
  ),
  hand_me_down: (
    <>
      {l('M2 12H13L20.5 6M13 12L20.5 18', 2.1)}
      {f('M8.5 7.8L15 12L8.5 16.2Z')}
      {dot(20, 6, 2)}
      {dot(20, 18, 2)}
    </>
  ),
  funnel: (
    <>
      {f('M3 4.2H21L14.2 13V20L9.8 18V13Z')}
      {brass('M2.5 3.4H21.5V6H2.5Z')}
      {hi('M7 8L10.8 12.6', 1)}
      {l('M12 20V22.4', 2)}
    </>
  ),
  crossfeed: (
    <>
      {l('M4 8H20M16 4.2L20 8L16 11.8', 2.1)}
      {l('M20 16H4M8 12.2L4 16L8 19.8', 2.1)}
      {rivet(12, 12, 1.8)}
    </>
  ),
  chain_letter: (
    <>
      {ring(7.2, 12, 4.2, 2.2)}
      {ring(16.8, 12, 4.2, 2.2)}
      {l('M9.5 12H14.5', 2.4)}
      {hi('M10.2 11.3H13.8', 0.8)}
    </>
  ),
  alternator: (
    <>
      {l('M4 7H14.2L11.2 4M20 17H9.8L12.8 20', 2.1)}
      {dot(19, 7, 2.5)}
      {dot(5, 17, 2.5)}
    </>
  ),
  slow_burn: (
    <>
      {f(FLAME, 0.8)}
      <circle cx="12" cy="15.2" r="3.4" fill={BRASS_DARK} stroke={INK} strokeWidth="0.9" />
      <circle cx="12" cy="15.2" r="2.7" fill="none" stroke={IVORY} strokeWidth="0.9" />
      <path d="M12 13.2V15.3L13.7 16.2" stroke={IVORY} strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  copy_press: (
    <>
      {f('M3.8 3.8H14V14H3.8Z', 0.6)}
      {f('M10 10H20.2V20.2H10Z')}
      {brass('M10 10H20.2V12.5H10Z')}
      {hi('M12 14.5H18M12 17.2H16.5', 1)}
    </>
  ),
  open_circuit: (
    <>
      {l('M2 12H8L15.2 5.6M16.2 12H22', 2.3)}
      {dot(8, 12, 2.2)}
      {dot(16.2, 12, 2.2)}
      <circle cx="14.6" cy="5.8" r="1.2" fill={IVORY} stroke={INK} strokeWidth="0.65" />
    </>
  ),
  // Multicast
  twin_barrel: (
    <>
      {f('M2 5H19.5V10H2Z')}
      {f('M2 14H19.5V19H2Z')}
      {brass('M6 4.6H9V10.4H6ZM6 13.6H9V19.4H6Z')}
      {hi('M10.5 6.8H17.5M10.5 15.8H17.5', 0.95)}
      {l('M21.8 7.5H23M21.8 16.5H23', 1.8)}
    </>
  ),
  tri_fan: (
    <>
      {l('M3.5 12L18 4.2M3.5 12H20M3.5 12L18 19.8', 2.1)}
      {rivet(3.5, 12, 1.8)}
      {dot(19, 3.8, 2.1)}
      {dot(21, 12, 2.1)}
      {dot(19, 20.2, 2.1)}
    </>
  ),
  ring_volley: (
    <>
      {ring(12, 12, 4.2, 1.8)}
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 12 12)`}>
          {dot(12, 3.2, 2.1)}
        </g>
      ))}
      <circle cx="12" cy="12" r="1.6" fill={BRASS} stroke={INK} strokeWidth="0.8" />
    </>
  ),
  burst_clock: (
    <>
      <circle cx="12" cy="13" r="8.2" fill="currentColor" fillOpacity="0.16" />
      {brass('M9 2H15V4.4H9Z')}
      {ring(12, 13, 8.2, 2)}
      {l('M12 8.2V13L16 15', 2)}
      <circle cx="12" cy="13" r="1.3" fill={IVORY} />
    </>
  ),
  // Triggers: a relay link into the event that fires it
  on_hit_trigger: (
    <>
      <circle cx="15" cy="12" r="6.8" fill="currentColor" fillOpacity="0.18" />
      {ring(15, 12, 6.8, 1.9)}
      {ring(15, 12, 2.8, 1.5)}
      {l('M1.5 12H12.2', 2.3)}
      <circle cx="15" cy="12" r="1.35" fill={IVORY} />
    </>
  ),
  on_kill_trigger: (
    <>
      {f(
        'M12 2C6 2 3 6 3 11C3 14 5 16 7 17V21H17V17C19 16 21 14 21 11C21 6 18 2 12 2Z'
      )}
      {hi('M7.5 5.4C9 4 11.5 3.6 14 4.2', 1.1)}
      <circle cx="8.6" cy="11" r="2.2" fill={INK} />
      <circle cx="15.4" cy="11" r="2.2" fill={INK} />
      <path d="M10.4 17.5V20.5M13.6 17.5V20.5" stroke={INK} strokeWidth="1.2" />
    </>
  ),
  on_crit_trigger: (
    <>
      {f(
        'M12 1.2L14.6 8.4L22.4 8.6L16.2 13.4L18.4 21.2L12 16.6L5.6 21.2L7.8 13.4L1.6 8.6L9.4 8.4Z'
      )}
      <polygon
        points="12,6.2 13.4,10.2 17.4,10.4 14.2,12.8 15.4,16.6 12,14.2 8.6,16.6 9.8,12.8 6.6,10.4 10.6,10.2"
        fill={IVORY}
        fillOpacity="0.78"
      />
    </>
  ),
  on_bounce_trigger: (
    <>
      {brass('M2.5 20H19.5V22.2H2.5Z')}
      {l('M3 3.2L10 17L17.8 6.2', 2.3)}
      {f('M13.8 3.2L21 2.2L19.8 9.8Z')}
      <circle cx="10" cy="17" r="1.5" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </>
  ),
  on_expire_trigger: (
    <>
      {f('M5.5 4.2H18.5V5.8L13.5 12L18.5 18.2V19.8H5.5V18.2L10.5 12L5.5 5.8Z', 0.65)}
      {brass('M4.5 2H19.5V4.5H4.5ZM4.5 19.5H19.5V22H4.5Z')}
      <path d="M8.2 19.4C9.2 16.5 14.8 16.5 15.8 19.4Z" fill={IVORY} stroke={INK} strokeWidth="0.7" />
    </>
  ),
  on_shatter_trigger: (
    <>
      {f('M11 2L4 8L8 13Z')}
      {f('M14 2L21 9L15 12Z')}
      {f('M9 15L3 15.4L8 22Z', 0.8)}
      {f('M13 15L21 14L15 22Z', 0.8)}
      <circle cx="12" cy="12.5" r="1.6" fill={IVORY} stroke={INK} strokeWidth="0.75" />
    </>
  ),
  in_flight_trigger: (
    <>
      {l('M1.5 8H16.5', 2.2)}
      {f('M15 3.8L23 8L15 12.2Z')}
      {l('M4.5 11.2V18M9.5 11.2V18M14.2 14V20', 1.9)}
      {dot(4.5, 19.8, 1.7)}
      {dot(9.5, 19.8, 1.7)}
      {dot(14.2, 20.8, 1.7)}
    </>
  ),
};

export { RelicCharm, type RelicCharmProps } from './RelicIcon';

function Glyph({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 drop-shadow-[0_1px_1px_rgba(12,6,2,0.55)] ${className}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function ModuleIcon({ id, className = 'w-6 h-6' }: { id: ModuleArchetypeId; className?: string }) {
  return (
    <span className="inline-flex shrink-0" style={{ color: MODULE_BLUEPRINTS[id].accentColor }}>
      <Glyph className={className}>{MODULE_ART[id]}</Glyph>
    </span>
  );
}
