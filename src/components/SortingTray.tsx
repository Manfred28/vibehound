import { ArrowLeft, ArrowRight, Link2, Lock } from 'lucide-react';
import { useState } from 'react';
import type { SortingRule } from '../game/challenges/flightLogs';
import {
  checkSorting,
  isJammed,
  isWelded,
  SORTING_RULES,
  type TrayPlace,
} from '../game/challenges/sorting';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { BarrelState, ModuleItem } from '../game/types';
import { ModuleIcon } from './ModuleIcon';

interface SortingTrayProps {
  barrel: BarrelState;
  rule: SortingRule;
  onMove: (from: TrayPlace, to: TrayPlace) => void;
}

const KIND_LABEL: Record<ModuleItem['kind'], string> = {
  projectile: 'Gun',
  modifier: 'Helper',
  multicast: 'Helper',
  trigger: 'Trigger',
};

/** The Sorting Room: a brass barrel, a tray of loose modules, and today's rule. */
export function SortingTray({ barrel, rule, onMove }: SortingTrayProps) {
  const [held, setHeld] = useState<TrayPlace | null>(null);
  const check = checkSorting(barrel, rule);
  const backwards = rule === 'reversed';

  const read = (p: TrayPlace) =>
    (p.place === 'slot' ? barrel.slots : barrel.reserve)[p.index] ?? null;
  const isHeld = (p: TrayPlace) => held?.place === p.place && held.index === p.index;
  const heldModule = held ? read(held) : null;

  const press = (p: TrayPlace) => {
    if (!held) {
      if (read(p)) setHeld(p);
      return;
    }
    if (!isHeld(p)) onMove(held, p);
    setHeld(null);
  };

  return (
    <section aria-label="Sorting tray" className="space-y-3 short:space-y-1.5">
      <header className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="font-display text-xl sm:text-2xl short:text-lg font-bold">
          {SORTING_RULES[rule].name}
        </h3>
        <p className="text-sm sm:text-base short:text-sm">{SORTING_RULES[rule].text}</p>
      </header>

      <div className="wh-walnut-panel rounded-xl p-2.5 sm:p-4 short:p-2 text-[#FAF2E2]">
        <p className="mb-1.5 short:mb-1 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F5CB72]">
          {backwards && <ArrowLeft className="w-4 h-4" />}
          {backwards ? 'Fires right to left' : 'Fires left to right'}
          {!backwards && <ArrowRight className="w-4 h-4" />}
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-6 short:grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: barrel.slotCount }, (_, i) => {
            const place: TrayPlace = { place: 'slot', index: i };
            const module = read(place);
            const jammed = isJammed(rule, i);
            const idle = check.idle[i];
            return (
              <button
                key={i}
                type="button"
                disabled={jammed}
                aria-pressed={isHeld(place)}
                aria-label={`Slot ${i + 1}: ${jammed ? 'jammed' : (module?.name ?? 'empty')}${idle ? `. ${idle}` : ''}`}
                onClick={() => press(place)}
                className={`wh-chamber-bore relative min-h-[96px] short:min-h-[74px] rounded-lg border-2 p-1.5 flex flex-col items-center justify-center gap-1 text-center ${
                  isHeld(place)
                    ? 'border-[#FDE047] ring-2 ring-[#FDE047]'
                    : idle
                      ? 'border-[#F87171]'
                      : isWelded(rule, i)
                        ? 'border-[#7DD3FC]'
                        : 'border-[#B88735]'
                } ${jammed ? 'opacity-60 cursor-default' : 'cursor-pointer hover:brightness-125'}`}
              >
                <span className="absolute left-1.5 top-1 text-[11px] font-bold text-[#D9C08C]">{i + 1}</span>
                {isWelded(rule, i) && (
                  <Link2 aria-hidden="true" className="absolute right-1.5 top-1 w-4 h-4 text-[#7DD3FC]" />
                )}
                {jammed ? (
                  <>
                    <Lock className="w-7 h-7 text-[#D9C08C]" />
                    <span className="text-xs font-bold">Jammed</span>
                  </>
                ) : module ? (
                  <>
                    <ModuleIcon id={module.archetypeId} className="w-8 h-8 short:w-6 short:h-6" />
                    <span className="text-xs font-bold leading-tight">{module.name}</span>
                    {idle && <span className="text-[11px] leading-tight text-[#FCA5A5]">{idle}</span>}
                  </>
                ) : (
                  <span className="text-xs text-[#BFA87E]">Empty</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        aria-label="Tray"
        role="group"
        className="flex flex-wrap items-stretch gap-1.5 sm:gap-2 rounded-lg border-2 border-dashed border-[#8A5E22]/60 bg-[#F4E3BC]/60 p-2 short:p-1.5 min-h-[60px]"
      >
        {barrel.reserve.map((m, i) => {
          const place: TrayPlace = { place: 'tray', index: i };
          return (
            <button
              key={m.uid}
              type="button"
              aria-pressed={isHeld(place)}
              onClick={() => press(place)}
              className={`min-h-[44px] px-2 rounded-md border-2 bg-[#FFF8E4] inline-flex items-center gap-2 text-sm font-bold cursor-pointer hover:bg-white ${
                isHeld(place) ? 'border-[#8E1724] ring-2 ring-[#8E1724]' : 'border-[#8A5E22]'
              }`}
            >
              <span className="wh-chamber-bore w-8 h-8 rounded border border-[#B88735] flex items-center justify-center">
                <ModuleIcon id={m.archetypeId} className="w-5 h-5" />
              </span>
              {m.name}
            </button>
          );
        })}
        {held?.place === 'slot' && (
          <button
            type="button"
            onClick={() => press({ place: 'tray', index: barrel.reserve.length })}
            className="min-h-[44px] px-3 rounded-md border-2 border-[#8E1724] text-sm font-bold text-[#8E1724] cursor-pointer"
          >
            Put it on the tray
          </button>
        )}
      </div>

      <p aria-live="polite" className="text-sm leading-snug min-h-[2.6em] short:min-h-0">
        {heldModule ? (
          <>
            <strong>
              {heldModule.name} ({KIND_LABEL[heldModule.kind]}).
            </strong>{' '}
            {MODULE_BLUEPRINTS[heldModule.archetypeId].baseSummary} Now pick where it goes.
          </>
        ) : (
          check.headline
        )}
      </p>
    </section>
  );
}
