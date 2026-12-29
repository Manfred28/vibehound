import type { FieldTuneUp } from '../game/types';
import { BrassCornerRivets } from './TactileChrome';
import { RuleText } from './Term';

/** Three blueprints to choose from. Chamber enchantments arm first, then need a chamber. */
export function TuneUpSheets({
  choices,
  armedId,
  onPick,
}: {
  choices: FieldTuneUp[];
  armedId: string | null;
  onPick: (tuneUp: FieldTuneUp) => void;
}) {
  const armed = choices.find((c) => c.id === armedId);
  return (
    <section className="space-y-3 short:space-y-2">
      <h3
        role="status"
        className="font-display text-lg sm:text-2xl short:text-base font-bold text-[#FFF6E0] drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]"
      >
        {armed ? `Pick a chamber below for ${armed.name}` : 'Pick a tune-up'}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 short:gap-3">
        {choices.map((tu, i) => (
          <div key={tu.id} className="card-deal" style={{ animationDelay: `${120 + i * 110}ms` }}>
            <button
              type="button"
              data-hotkey={i + 1}
              onClick={() => onPick(tu)}
              className={`wh-blueprint-sheet relative w-full h-full text-left rounded-xl p-4 short:p-3 flex flex-col gap-1.5 cursor-pointer transition-transform hover:-translate-y-1 ${
                armedId === tu.id ? 'ring-2 ring-[#FDE047]' : 'hover:ring-2 hover:ring-sky-300/80'
              }`}
            >
              <BrassCornerRivets inset="inset-1.5" />
              <span className="font-display text-lg short:text-base font-bold text-white leading-tight">
                <span className="hidden pointer-fine:inline-block wh-keycap mr-1.5 align-[0.1em]">
                  {i + 1}
                </span>
                {tu.name}
              </span>
              <span className="text-sm short:text-xs text-sky-50 leading-snug">
                <RuleText text={tu.description} />
              </span>
              <span className="mt-auto pt-1 text-xs font-semibold text-sky-200">
                {tu.kind === 'slot_enchant' ? 'Goes on one chamber' : 'Fitted to the plane'}
              </span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
