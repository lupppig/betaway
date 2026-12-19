import { OUTCOMES, type EsportsEventResponse } from '@betaway/contracts';
import { mainMarkets } from '../text';
import { OddsButton } from './odds-button';

// Names of clubs do not fit. They are beside the buttons, in the same colours.
const RESULTS = { HOME_WIN: 'Home', DRAW: 'Draw', AWAY_WIN: 'Away' };

/** The odds to bet on from a list: a side each, or home, draw and away in football. */
export function MainOdds({ event }: { event: EsportsEventResponse }) {
  const markets = mainMarkets(event);
  if (event.game === 'FOOTBALL') {
    return (
      <div className="grid grid-cols-3 gap-2">
        {markets.map((market) => (
          <OddsButton
            key={market.id}
            event={event}
            market={market}
            outcome="HOME"
            label={RESULTS[market.kind as keyof typeof RESULTS]}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {markets.flatMap((market) =>
        OUTCOMES.map((outcome) => (
          <OddsButton key={outcome} event={event} market={market} outcome={outcome} />
        )),
      )}
    </div>
  );
}
