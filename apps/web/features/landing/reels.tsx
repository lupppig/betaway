import { CasinoSymbol, type CasinoSymbolName } from './casino-symbol';

const REELS: { symbols: CasinoSymbolName[]; tone: string }[] = [
  { symbols: ['spade', 'heads', 'diamond', 'logo', 'heart'], tone: 'bg-lime text-ground' },
  { symbols: ['tails', 'club', 'logo', 'heart', 'spade'], tone: 'bg-surface-raised text-ink' },
  { symbols: ['diamond', 'heart', 'tails', 'club', 'heads'], tone: 'bg-amber text-ground' },
];

/** Slot-machine reels running up and down. Decorative. */
export function Reels() {
  return (
    <div aria-hidden className="moving grid h-80 grid-cols-3 gap-3 lg:h-full lg:min-h-[34rem]">
      {REELS.map(({ symbols, tone }, index) => (
        <div key={index} className={`relative overflow-hidden rounded-md ${tone}`}>
          <div className={`reel absolute inset-x-0 top-0 ${index === 1 ? 'reel-reverse' : ''}`}>
            {[...symbols, ...symbols, ...symbols, ...symbols].map((symbol, position) => (
              <div key={position} className="p-[16%]">
                <CasinoSymbol symbol={symbol} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
