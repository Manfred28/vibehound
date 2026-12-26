import { compileFlightPlan, getFight, type FlightState } from '../game/challenges/flight';
import { MODULE_BLUEPRINTS } from '../game/ordnance/moduleCatalog';
import type { ModuleArchetypeId } from '../game/types';
import { ModuleIcon } from './ModuleIcon';

interface OfferTableProps {
  flight: FlightState;
  onChoose: (id: ModuleArchetypeId | null) => void;
}

/** Volleys per second with the given offer bolted in. */
function getFireRate(flight: FlightState, offer: ModuleArchetypeId | null): string {
  const { blocks } = compileFlightPlan({ ...flight, offer });
  const total = blocks.reduce((sum, b) => sum + b.fireIntervalSec, 0);
  return total > 0 ? (blocks.length / total).toFixed(1) : '0';
}

/** Empty Chamber: the next squad, three modules picked for it, and what each does to the fire rate. */
export function OfferTable({ flight, onChoose }: OfferTableProps) {
  const offers = getFight(flight).offers;
  const filled = flight.barrel.slots.filter((m) => m !== null);

  return (
    <section aria-label="Bolting table" className="space-y-3 short:space-y-2">
      <div className="wh-walnut-panel rounded-xl p-2.5 sm:p-3 text-[#FAF2E2] flex flex-wrap items-center gap-2">
        <ul aria-label="Your barrel" className="flex flex-wrap gap-1.5">
          {flight.barrel.slots.map((m, i) => (
            <li
              key={m?.uid ?? i}
              title={m?.name ?? 'Empty'}
              className="wh-chamber-bore w-11 h-11 short:w-9 short:h-9 rounded-md border border-[#B88735] flex items-center justify-center"
            >
              {m && <ModuleIcon id={m.archetypeId} className="w-7 h-7 short:w-5 short:h-5" />}
            </li>
          ))}
        </ul>
        <p className="text-sm font-bold">
          {flight.barrel.slotCount - filled.length} empty, {getFireRate(flight, null)} volleys a second
        </p>
      </div>

      {offers && (
        <>
          <h3 className="font-display text-xl short:text-lg font-bold">Next: {offers.squad}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 short:grid-cols-4 gap-2">
            {[null, ...offers.modules].map((id) => {
              const chosen = flight.offer === id;
              return (
                <button
                  key={id ?? 'none'}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => onChoose(id)}
                  className={`p-2.5 rounded-lg border-2 text-left cursor-pointer space-y-1 ${
                    chosen
                      ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
                      : 'bg-[#FFF8E4] border-[#8A5E22] hover:bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 font-display text-base font-bold leading-tight">
                    {id && (
                      <span className="wh-chamber-bore w-8 h-8 shrink-0 rounded-md flex items-center justify-center">
                        <ModuleIcon id={id} className="w-5 h-5" />
                      </span>
                    )}
                    {id ? MODULE_BLUEPRINTS[id].name : 'Leave it empty'}
                  </span>
                  {id && (
                    <span className="block text-[13px] leading-tight">
                      {MODULE_BLUEPRINTS[id].baseSummary}
                    </span>
                  )}
                  <span className="block text-[13px] font-bold">
                    {getFireRate(flight, id)} volleys a second
                  </span>
                  {id === offers.suits && (
                    <span className="block text-[13px] font-bold text-[#8A5A00] bg-[#F9DE8C] rounded px-1.5 w-fit">
                      Suits this squad
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-sm">
            {offers.costsRepair && flight.hullGained > 0
              ? `It stays in for the rest of the flight. Taking one also costs the ${flight.hullGained} hull just repaired.`
              : 'It stays in for the rest of the flight.'}
          </p>
        </>
      )}
    </section>
  );
}
