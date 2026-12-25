import { BETS, canBet, ROOK_HAND_DAMAGE, type Bet, type FlightState, type RookHand } from '../game/challenges/flight';
import { SpeakerPortrait } from './RadioChatterOverlay';

const HANDS: Record<RookHand, { name: string; cards: readonly string[]; text: string }> = {
  weak: { name: 'Weak hand', cards: ['2♣', '5♦', '9♠'], text: 'He hits much softer.' },
  even: { name: 'Even hand', cards: ['J♠', 'J♥', '4♣'], text: 'He hits as hard as ever.' },
  strong: { name: 'Strong hand', cards: ['A♠', 'A♥', 'A♦'], text: 'He hits much harder.' },
};

const BET_COST: Record<Bet, string> = {
  0: 'No extra attacks',
  10: 'Wider card throws',
  20: 'And one more dive',
  30: 'And hardly a pause',
};

function Card({ face }: { face: string | null }) {
  const red = face?.includes('♥') || face?.includes('♦');
  return (
    <span
      aria-hidden="true"
      className={`w-11 h-16 sm:w-14 sm:h-20 short:w-9 short:h-12 rounded-md border-2 shadow-md shadow-black/40 inline-flex items-center justify-center font-display text-lg sm:text-2xl short:text-base font-bold ${
        face
          ? `bg-[#FFF8E4] border-[#8A5E22] ${red ? 'text-[#A11C2B]' : 'text-[#1F1409]'}`
          : 'bg-[repeating-linear-gradient(45deg,#7F1D2D_0_5px,#5E1220_5px_10px)] border-[#F4CE78]'
      }`}
    >
      {face}
    </span>
  );
}

/** Rook's table: his hand face up, and how much hull goes in the pot. */
export function BettingTable({ flight, onBet }: { flight: FlightState; onBet: (bet: Bet) => void }) {
  const hand = flight.hands[flight.fight];
  const { name, cards, text } = HANDS[hand];
  const later = flight.hands.length - flight.fight - 1;
  const damage = Math.round((ROOK_HAND_DAMAGE[hand] - 1) * 100);

  return (
    <section aria-label="Rook's table" className="space-y-3 short:space-y-2">
      <div className="rounded-xl border-4 border-[#5B3414] bg-[radial-gradient(ellipse_at_center,#1E6148_0%,#0E3A2B_100%)] p-3 sm:p-5 short:p-2 text-[#FAF2E2] flex flex-wrap items-center gap-3 sm:gap-6">
        {/* The briefing already shows him before the first duel. */}
        {flight.fight > 0 && (
          <SpeakerPortrait speakerId="rook_calloway" sizeClass="w-16 h-16 sm:w-24 sm:h-24 short:w-12 short:h-12" />
        )}
        <div className="flex gap-1.5">
          {cards.map((c) => (
            <Card key={c} face={c} />
          ))}
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-xl sm:text-2xl short:text-lg font-bold text-[#FFE3A0]">{name}</h3>
          <p className="text-sm sm:text-base">
            {text}
            {damage !== 0 && ` (${damage > 0 ? '+' : ''}${damage}% damage)`}
          </p>
        </div>
        {later > 0 && (
          <div className="ml-auto flex items-center gap-1.5" aria-label={`${later} more to come`}>
            {Array.from({ length: later }, (_, i) => (
              <Card key={i} face={null} />
            ))}
          </div>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="font-display text-lg font-bold">How much hull goes on the table?</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 short:grid-cols-4 gap-2">
          {BETS.map((bet) => (
            <button
              key={bet}
              type="button"
              disabled={!canBet(flight, bet)}
              aria-pressed={flight.bet === bet}
              onClick={() => onBet(bet)}
              className={`min-h-[72px] short:min-h-[56px] p-2 rounded-lg border-2 text-left cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                flight.bet === bet
                  ? 'bg-[#6B3A12] border-[#3A1D07] text-[#FFF1CE]'
                  : 'bg-[#FFF8E4] border-[#8A5E22] enabled:hover:bg-white'
              }`}
            >
              <strong className="block font-display text-lg leading-tight">
                {bet === 0 ? 'Nothing' : `${bet} hull`}
              </strong>
              <span className="text-[13px] leading-tight">{BET_COST[bet]}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <p aria-live="polite" className="text-sm sm:text-base">
        {flight.bet === 0
          ? `You fly with all ${flight.hull} hull.`
          : `You fly with ${flight.hull - flight.bet} hull. Win, and ${flight.bet * 2} comes back.`}
      </p>
    </section>
  );
}
