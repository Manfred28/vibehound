import type { ScenePictureId } from '../game/story/sceneTypes';

const ALT: Record<ScenePictureId, string> = {
  platform: 'A small lit platform in the clouds, with an old terrier at the crank of a huge brass music box',
  kitchen: 'A kitchen table at night under a lamp, with a blank envelope, a pen and a plate of toast',
};

/** Drawn stand-ins for the two pictures of the ending, until they are painted. */
export function ScenePicture({ id }: { id: ScenePictureId }) {
  return (
    <svg
      role="img"
      aria-label={ALT[id]}
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      className="absolute left-1/2 top-[5%] short:top-2 h-[54%] w-[min(94vw,1000px)] short:w-auto short:aspect-video -translate-x-1/2 rounded-lg border-2 border-[#B88735] shadow-2xl shadow-black/80"
    >
      {id === 'platform' ? <Platform /> : <Kitchen />}
    </svg>
  );
}

function Gear({ x, y, r, teeth, fill }: { x: number; y: number; r: number; teeth: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={fill} stroke="#1A0F07" strokeWidth="3">
      {Array.from({ length: teeth }, (_, i) => (
        <rect key={i} x={-r * 0.09} y={-r * 1.13} width={r * 0.18} height={r * 0.24} transform={`rotate(${(i * 360) / teeth})`} />
      ))}
      <circle r={r} />
      <circle r={r * 0.68} fill="none" strokeWidth="2" />
      <circle r={r * 0.2} fill="#1A0F07" />
    </g>
  );
}

function Platform() {
  return (
    <>
      <defs>
        <radialGradient id="platform-glow" cx="50%" cy="58%" r="60%">
          <stop offset="0" stopColor="#F5B955" />
          <stop offset="0.35" stopColor="#7A4B25" />
          <stop offset="1" stopColor="#0C1322" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#platform-glow)" />
      <Gear x={150} y={120} r={96} teeth={22} fill="#5B3D1C" />
      <Gear x={505} y={105} r={120} teeth={26} fill="#4A3218" />
      <Gear x={335} y={60} r={62} teeth={16} fill="#6E4B22" />
      <rect x="215" y="150" width="210" height="74" rx="37" fill="#C08A35" stroke="#1A0F07" strokeWidth="4" />
      {Array.from({ length: 48 }, (_, i) => (
        <circle key={i} cx={236 + (i % 12) * 15.4} cy={166 + Math.floor(i / 12) * 14} r={(i * 7) % 3 === 0 ? 3 : 1.6} fill="#3A2208" />
      ))}
      <path d="M425 187h34v34h26" fill="none" stroke="#1A0F07" strokeWidth="14" strokeLinejoin="round" />
      <path d="M425 187h34v34h26" fill="none" stroke="#E2B45C" strokeWidth="8" strokeLinejoin="round" />
      <path d="M130 292h400l-34 26H164z" fill="#3B2411" stroke="#1A0F07" strokeWidth="4" />
      {/* Buster at the crank */}
      <g stroke="#1A0F07" strokeWidth="3.5" strokeLinejoin="round">
        <path d="M498 292l4-52q2-22 22-22t24 24l4 50z" fill="#6B4A2B" />
        <path d="M508 244l-24-22" stroke="#C9A06A" strokeWidth="11" strokeLinecap="round" />
        <circle cx="524" cy="198" r="19" fill="#C9A06A" />
        <path d="M509 198q-15 2-17 11q10 7 21 0z" fill="#E6CFA4" />
        <path d="M530 184q14-4 15 16q-9 4-15-4z" fill="#7A5630" />
        <path d="M509 217q14 9 32 1l2 9q-18 8-35-1z" fill="#A11C2B" />
      </g>
      <circle cx="516" cy="195" r="2.6" fill="#1A0F07" />
      <circle cx="494" cy="205" r="3.4" fill="#1A0F07" />
      <path d="M176 292v-62" stroke="#1A0F07" strokeWidth="6" />
      <circle cx="176" cy="222" r="13" fill="#FFE7A6" stroke="#1A0F07" strokeWidth="3" />
      <g fill="#AEB9C9" opacity="0.32">
        <ellipse cx="70" cy="340" rx="180" ry="40" />
        <ellipse cx="330" cy="352" rx="210" ry="34" />
        <ellipse cx="585" cy="338" rx="170" ry="42" />
      </g>
    </>
  );
}

function Kitchen() {
  return (
    <>
      <defs>
        <radialGradient id="kitchen-glow" cx="50%" cy="42%" r="65%">
          <stop offset="0" stopColor="#F7CE7E" />
          <stop offset="0.45" stopColor="#9A6232" />
          <stop offset="1" stopColor="#241408" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#kitchen-glow)" />
      <rect x="62" y="52" width="130" height="126" rx="4" fill="#14213A" stroke="#3A2110" strokeWidth="9" />
      <path d="M127 52v126M62 115h130" stroke="#3A2110" strokeWidth="6" />
      <g fill="#F5E7B8">
        <circle cx="88" cy="80" r="2" />
        <circle cx="152" cy="92" r="2" />
        <circle cx="172" cy="150" r="1.6" />
      </g>
      <path d="M320 0v50" stroke="#1A0F07" strokeWidth="4" />
      <path d="M272 88q48-76 96 0z" fill="#8E1724" stroke="#1A0F07" strokeWidth="4" />
      <ellipse cx="320" cy="89" rx="30" ry="7" fill="#FFF3C9" />
      <path d="M470 122h122M470 178h122" stroke="#3A2110" strokeWidth="8" />
      <g stroke="#1A0F07" strokeWidth="3">
        <rect x="484" y="90" width="22" height="30" rx="4" fill="#C9A15A" />
        <rect x="516" y="82" width="26" height="38" rx="4" fill="#4F6B2C" />
        <circle cx="566" cy="106" r="14" fill="#D9C49E" />
        <rect x="498" y="146" width="66" height="30" rx="3" fill="#6B3A12" />
      </g>
      <path d="M20 262h600l20 98H0z" fill="#7A4A22" stroke="#1A0F07" strokeWidth="4" />
      <path d="M12 300h616M6 332h628" stroke="#5C3617" strokeWidth="3" />
      {/* The blank envelope and the pen */}
      <g stroke="#1A0F07" strokeWidth="3" strokeLinejoin="round">
        <path d="M250 284l124-6 10 48-130 6z" fill="#F6EBCB" />
        <path d="M250 284l70 24 54-30" fill="none" />
        <path d="M398 318l62-46 7 9-62 44-11 3z" fill="#1F2937" />
      </g>
      {/* Toast */}
      <ellipse cx="152" cy="304" rx="58" ry="17" fill="#EFE3C4" stroke="#1A0F07" strokeWidth="3" />
      <path d="M118 296q-2-16 14-16h34q16 0 14 16l-4 10h-54z" fill="#C98A3E" stroke="#1A0F07" strokeWidth="3" />
      {/* Tea */}
      <path d="M510 276h46v22q0 14-16 14h-14q-16 0-16-14z" fill="#E8D9B0" stroke="#1A0F07" strokeWidth="3" />
      <path d="M556 282q16 0 14 12t-16 8" fill="none" stroke="#1A0F07" strokeWidth="4" />
      <path d="M524 266q-6-10 2-18t0-18M542 266q-6-10 2-18" fill="none" stroke="#FFF3C9" strokeWidth="3" opacity="0.6" />
    </>
  );
}
