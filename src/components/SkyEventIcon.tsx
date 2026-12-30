import { useId } from 'react';
import type { WaveModifierId } from '../game/types';

interface SkyEventIconProps {
  id: WaveModifierId;
  size?: number;
  framed?: boolean;
  className?: string;
}

const SKY_EVENT_FRAME_STYLES: Record<WaveModifierId, string> = {
  hold_the_line:
    'bg-gradient-to-b from-[#16362E] to-[#0A1A16] border-[#6EE7B7]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.24),0_2px_4px_rgba(0,0,0,0.5)]',
  treasure_cat:
    'bg-gradient-to-b from-[#3A2811] to-[#1A1208] border-[#F5B041]/75 shadow-[inset_0_1px_0_rgba(255,244,214,0.28),0_2px_4px_rgba(0,0,0,0.5)]',
  swarm:
    'bg-gradient-to-b from-[#3A1622] to-[#190A10] border-[#FB7185]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.22),0_2px_4px_rgba(0,0,0,0.5)]',
  ace_squadron:
    'bg-gradient-to-b from-[#362612] to-[#181007] border-[#FBBF24]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.26),0_2px_4px_rgba(0,0,0,0.5)]',
  flak_barrage:
    'bg-gradient-to-b from-[#381C10] to-[#1A0C06] border-[#FB923C]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.24),0_2px_4px_rgba(0,0,0,0.5)]',
  high_altitude_crosswind:
    'bg-gradient-to-b from-[#132B3A] to-[#09151E] border-[#7DD3FC]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.24),0_2px_4px_rgba(0,0,0,0.5)]',
  airship_escort:
    'bg-gradient-to-b from-[#342A12] to-[#171208] border-[#FCD34D]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.26),0_2px_4px_rgba(0,0,0,0.5)]',
  stormfront_slalom:
    'bg-gradient-to-b from-[#112A3D] to-[#08131E] border-[#7DD3FC]/75 shadow-[inset_0_1px_0_rgba(255,244,214,0.24),0_2px_4px_rgba(0,0,0,0.5)]',
  rival_ace_duel:
    'bg-gradient-to-b from-[#3B162F] to-[#1A0915] border-[#F472B6]/70 shadow-[inset_0_1px_0_rgba(255,244,214,0.24),0_2px_4px_rgba(0,0,0,0.5)]',
};

const INK = '#180E06';

function renderSkyEventGlyph(id: WaveModifierId, uid: string) {
  const brassId = `${uid}-brass`;
  const rubyId = `${uid}-ruby`;
  const skyId = `${uid}-sky`;
  const emeraldId = `${uid}-emerald`;

  const defs = (
    <defs>
      <linearGradient id={brassId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFF0B8" />
        <stop offset="48%" stopColor="#E4A843" />
        <stop offset="100%" stopColor="#8F5516" />
      </linearGradient>
      <linearGradient id={rubyId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FDA4AF" />
        <stop offset="45%" stopColor="#E11D48" />
        <stop offset="100%" stopColor="#7F1D1D" />
      </linearGradient>
      <linearGradient id={skyId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="55%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0369A1" />
      </linearGradient>
      <radialGradient id={emeraldId} cx="38%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#A7F3D0" />
        <stop offset="55%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#064E3B" />
      </radialGradient>
    </defs>
  );

  switch (id) {
    case 'hold_the_line':
      return (
        <g>
          {defs}
          {/* Ink-backed brass compass beacon capture ring */}
          <circle cx="16" cy="16" r="10.4" fill="none" stroke={INK} strokeWidth="3.4" strokeDasharray="4.8 2.4" />
          <circle cx="16" cy="16" r="10.4" fill="none" stroke="#34D399" strokeWidth="1.8" strokeDasharray="4.8 2.4" />
          <path d="M16 3.2 V7.4 M16 24.6 V28.8 M3.2 16 H7.4 M24.6 16 H28.8" stroke={INK} strokeWidth="3.3" strokeLinecap="round" />
          <path d="M16 3.2 V7.4 M16 24.6 V28.8 M3.2 16 H7.4 M24.6 16 H28.8" stroke={`url(#${brassId})`} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16" cy="16" r="5.6" fill={`url(#${emeraldId})`} stroke={INK} strokeWidth="1.4" />
          <circle cx="16" cy="16" r="2.2" fill="#FEF9C3" stroke={INK} strokeWidth="0.7" />
        </g>
      );

    case 'treasure_cat':
      return (
        <g>
          {defs}
          {/* Gilded feline crown with cloisonné ruby */}
          <path
            d="M5.2 22.5 L7.4 10 L12.8 15.2 L16 8 L19.2 15.2 L24.6 10 L26.8 22.5 Z"
            fill={`url(#${brassId})`}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="5.8" y="22.2" width="20.4" height="3.6" rx="1.2" fill="#A16207" stroke={INK} strokeWidth="1.3" />
          <path d="M8.5 23.6 H23.5" stroke="#FEF3C7" strokeOpacity="0.6" strokeWidth="0.9" strokeLinecap="round" />
          <polygon points="16,13.6 18.6,17.2 16,20.8 13.4,17.2" fill={`url(#${rubyId})`} stroke={INK} strokeWidth="1.1" />
          <circle cx="15.4" cy="16.4" r="0.85" fill="#FFF7ED" />
          <circle cx="7.4" cy="9.4" r="1.3" fill="#FEF08A" stroke={INK} strokeWidth="0.85" />
          <circle cx="16" cy="7.4" r="1.5" fill="#FEF08A" stroke={INK} strokeWidth="0.85" />
          <circle cx="24.6" cy="9.4" r="1.3" fill="#FEF08A" stroke={INK} strokeWidth="0.85" />
        </g>
      );

    case 'swarm':
      return (
        <g>
          {defs}
          {/* Four-edge converging ambush chevrons with dark ink backing */}
          <path
            d="M12 6.2 L16 10.2 L20 6.2 M12 25.8 L16 21.8 L20 25.8 M6.2 12 L10.2 16 L6.2 20 M25.8 12 L21.8 16 L25.8 20"
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 6.2 L16 10.2 L20 6.2 M12 25.8 L16 21.8 L20 25.8 M6.2 12 L10.2 16 L6.2 20 M25.8 12 L21.8 16 L25.8 20"
            stroke="#FB7185"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4" fill={`url(#${rubyId})`} stroke={INK} strokeWidth="1.3" />
          <circle cx="15" cy="14.9" r="1.15" fill="#FFE4E6" />
        </g>
      );

    case 'ace_squadron':
      return (
        <g>
          {defs}
          {/* Winged brass ace chevron insignia */}
          <path
            d="M4 13.5 L12 13.5 L16 17.5 L20 13.5 L28 13.5 L24.8 19 L16 23.6 L7.2 19 Z"
            fill={`url(#${brassId})`}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M7.5 16.2 H11.5 M20.5 16.2 H24.5" stroke={INK} strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
          <polygon
            points="16,5.5 17.9,10 22.8,10.3 19,13.4 20.1,18.2 16,15.5 11.9,18.2 13,13.4 9.2,10.3 14.1,10"
            fill="#FEF08A"
            stroke={INK}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="12" r="1.2" fill="#FFFBEB" />
        </g>
      );

    case 'flak_barrage':
      return (
        <g>
          {defs}
          {/* Anti-air artillery rangefinder crosshair & blast cloud */}
          <circle cx="16" cy="16" r="9.8" fill="none" stroke={INK} strokeWidth="3.4" />
          <circle cx="16" cy="16" r="9.8" fill="none" stroke="#F97316" strokeWidth="1.8" />
          <path d="M16 3.5 V8.6 M16 23.4 V28.5 M3.5 16 H8.6 M23.4 16 H28.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M16 3.5 V8.6 M16 23.4 V28.5 M3.5 16 H8.6 M23.4 16 H28.5" stroke={`url(#${brassId})`} strokeWidth="1.7" strokeLinecap="round" />
          <polygon
            points="16,9.5 18.2,13.6 22.4,12.6 19.6,16 22.2,19.8 17.8,18.8 16,22.6 14.2,18.8 9.8,19.8 12.4,16 9.6,12.6 13.8,13.6"
            fill={`url(#${rubyId})`}
            stroke={INK}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2" fill="#FEF08A" />
        </g>
      );

    case 'high_altitude_crosswind':
      return (
        <g>
          {defs}
          {/* Sweeping ink-backed gale ribbons */}
          <path
            d="M4.8 10.8 H22 C24.6 10.8 26 9.2 25 7.5 M3.8 16.4 H26.2 M6.8 22 H21 C23.6 22 24.6 23.6 23.6 25.2"
            stroke={INK}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M4.8 10.8 H22 C24.6 10.8 26 9.2 25 7.5" stroke={`url(#${skyId})`} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M3.8 16.4 H26.2" stroke="#E0F2FE" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M6.8 22 H21 C23.6 22 24.6 23.6 23.6 25.2" stroke="#38BDF8" strokeWidth="2.3" strokeLinecap="round" />
        </g>
      );

    case 'airship_escort':
      return (
        <g>
          {defs}
          {/* Painted postal dirigible facing right */}
          <path d="M7.2 10.6 L3.8 7.8 L9.4 11.6 Z M7.2 17.4 L3.8 20.2 L9.4 16.4 Z" fill="#9A3412" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="16.8" cy="14" rx="10.2" ry="6.4" fill={`url(#${brassId})`} stroke={INK} strokeWidth="1.5" />
          <path d="M9.6 11.2 C13 9.4 20.5 9.4 23.6 11.2" stroke="#FFFBEB" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M10.2 14.4 H23.6" stroke={INK} strokeOpacity="0.55" strokeWidth="1.1" strokeDasharray="2.5 2" />
          <rect x="12.2" y="20.4" width="8.2" height="3.8" rx="1.2" fill="#78350F" stroke={INK} strokeWidth="1.25" />
          <circle cx="14.4" cy="22.3" r="0.7" fill="#FEF08A" />
          <circle cx="16.4" cy="22.3" r="0.7" fill="#FEF08A" />
          <circle cx="18.4" cy="22.3" r="0.7" fill="#FEF08A" />
        </g>
      );

    case 'stormfront_slalom':
      return (
        <g>
          {defs}
          {/* Twin slalom pylons with ink outline and golden beacons */}
          <path d="M10 3.8 V11 M10 21 V28.2 M22 3.8 V11 M22 21 V28.2" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
          <path d="M10 3.8 V11 M10 21 V28.2 M22 3.8 V11 M22 21 V28.2" stroke={`url(#${skyId})`} strokeWidth="2.4" strokeLinecap="round" />
          {[
            [10, 11.4],
            [10, 20.6],
            [22, 11.4],
            [22, 20.6],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.3" fill={`url(#${brassId})`} stroke={INK} strokeWidth="1.1" />
          ))}
          <path d="M12.8 16 H19.4 M16.8 13.2 L19.8 16 L16.8 18.8" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.8 16 H19.4 M16.8 13.2 L19.8 16 L16.8 18.8" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case 'rival_ace_duel':
      return (
        <g>
          {defs}
          {/* Crossed duelist sabre wings & enamelled star medallion */}
          <path d="M6.8 24.4 L25.2 7.6 M25.2 24.4 L6.8 7.6" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />
          <path d="M6.8 24.4 L25.2 7.6 M25.2 24.4 L6.8 7.6" stroke="#F472B6" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="16" r="5.6" fill={`url(#${rubyId})`} stroke={INK} strokeWidth="1.4" />
          <circle cx="16" cy="16" r="4.6" fill="none" stroke="#FDE68A" strokeOpacity="0.65" strokeWidth="0.7" />
          <polygon
            points="16,12 17.2,14.8 20.2,15 17.9,16.9 18.6,19.8 16,18.2 13.4,19.8 14.1,16.9 11.8,15 14.8,14.8"
            fill="#FEF08A"
            stroke={INK}
            strokeWidth="0.8"
          />
        </g>
      );
  }
}

export function SkyEventIcon({
  id,
  size = 24,
  framed = true,
  className = '',
}: SkyEventIconProps) {
  const uid = useId();
  const svg = (
    <svg
      width={framed ? Math.round(size * 0.8) : size}
      height={framed ? Math.round(size * 0.8) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]' : `shrink-0 ${className}`}
    >
      {renderSkyEventGlyph(id, uid)}
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-md border shrink-0 ${SKY_EVENT_FRAME_STYLES[id]} ${className}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute top-[2px] left-[2px] w-[2px] h-[2px] rounded-full bg-[#FEF3C7]/65" />
      <span aria-hidden="true" className="pointer-events-none absolute top-[2px] right-[2px] w-[2px] h-[2px] rounded-full bg-[#FEF3C7]/65" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-[2px] left-[2px] w-[2px] h-[2px] rounded-full bg-[#FEF3C7]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-[2px] right-[2px] w-[2px] h-[2px] rounded-full bg-[#FEF3C7]/45" />
      {svg}
    </span>
  );
}
