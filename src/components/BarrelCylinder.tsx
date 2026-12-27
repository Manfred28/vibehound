import { useRef } from 'react';
import type { ModuleItem } from '../game/types';
import { nextCylinderAngle } from '../ui/cylinder';
import { prefersReducedMotion } from '../ui/motion';
import { ModuleIcon } from './ModuleIcon';

/** Your real barrel on the HUD: the loaded chambers glow and turn up to the firing pin. */
export function BarrelCylinder({
  slots,
  loadedSlots,
  splitAt = null,
  linkCharge,
}: {
  slots: (ModuleItem | null)[];
  /** Chambers that fire on the next volley. */
  loadedSlots: number[];
  /** First chamber of Barrel B with Twin Breech Split, or `null` for one barrel. */
  splitAt?: number | null;
  /** Current recharge fraction (0..1) for linked payload chambers, keyed by slot index. */
  linkCharge?: Record<number, number>;
}) {
  const angleRef = useRef(0);
  angleRef.current = nextCylinderAngle(angleRef.current, loadedSlots[0] ?? 0, slots.length);
  const angle = angleRef.current;
  const radius = slots.length > 6 ? 31 : 28;
  const bore = slots.length > 6 ? 21 : 25;
  const reducedMotion = prefersReducedMotion();

  return (
    <div aria-hidden="true" className="relative w-[92px] h-[92px] short:scale-75 short:origin-bottom-left">
      <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 w-3 h-2.5 rounded-b-sm bg-gradient-to-b from-[#FFF3C4] to-[#C89132] border border-[#3C2208]" />
      <div
        className="wh-hud-bezel relative w-full h-full rounded-full transition-transform duration-150 ease-out"
        style={{ transform: `rotate(${angle}deg)` }}
      >
        <span className="absolute inset-[42%] rounded-full bg-[#B58435] border border-[#241508]" />
        {slots.map((item, i) => {
          const deg = (i / slots.length) * 360;
          const loaded = loadedSlots.includes(i);
          const inB = splitAt !== null && i >= splitAt;
          const charge = linkCharge?.[i];
          const draining = charge !== undefined && charge < 0.99;
          return (
            <span
              key={i}
              className={`absolute left-1/2 top-1/2 flex items-center justify-center rounded-full border-[1.5px] overflow-hidden ${
                inB
                  ? loaded
                    ? 'bg-[#0C3B5B] border-[#9BDCFF] shadow-[0_0_8px_#4DB8FF]'
                    : 'bg-[#081019] border-[#2F6E96]'
                  : loaded
                    ? 'bg-[#5B3A0C] border-[#FFE27A] shadow-[0_0_8px_#FFD34D]'
                    : 'bg-[#191008] border-[#966B27]'
              }`}
              style={{
                width: bore,
                height: bore,
                margin: -bore / 2,
                transform: `rotate(${deg}deg) translateY(-${radius}px) rotate(${-deg - angle}deg)`,
                opacity: reducedMotion && draining ? 0.45 + 0.55 * charge : undefined,
              }}
            >
              {!reducedMotion && draining && (
                <span
                  className="absolute inset-x-0 top-0 bg-[#0B0805]/70 pointer-events-none transition-[height] duration-100 ease-linear"
                  style={{ height: `${Math.round((1 - charge) * 100)}%` }}
                />
              )}
              {item && <ModuleIcon id={item.archetypeId} className="relative z-10 w-4 h-4" />}
            </span>
          );
        })}
      </div>
    </div>
  );
}
