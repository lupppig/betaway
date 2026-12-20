'use client';

import type { CryptoAsset, CryptoAssetsResponse } from '@betaway/contracts';
import { CopyIcon, WarningIcon } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { useAction } from '@/lib/use-action';
import { getAddress, simulateDeposit } from '../api';

/**
 * Deposits in crypto: the player picks a coin, gets their own address for it, and sends coins
 * there from any wallet. They are credited in naira once the network confirms them.
 */
export function CryptoDeposit({ assets, simulated }: Omit<CryptoAssetsResponse, 'enabled'>) {
  const [asset, setAsset] = useState<CryptoAsset>(assets[0]!.asset);
  const [shown, setShown] = useState<{ asset: CryptoAsset; address: string } | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const chosen = assets.find((item) => item.asset === asset)!;
  const address = shown?.asset === asset ? shown.address : null;

  const reveal = useAction(async () => {
    setShown(await getAddress({ asset }));
    setCopied(null);
  });

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-semibold tracking-wide text-muted uppercase">Coin</legend>
        <div className="mt-2 grid gap-1.5">
          {assets.map((item) => (
            <label
              key={item.asset}
              className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-sm bg-plate px-4 has-checked:bg-brand has-checked:text-plate has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="crypto-asset"
                className="sr-only"
                checked={asset === item.asset}
                onChange={() => setAsset(item.asset)}
              />
              <span className="font-display text-lg font-bold uppercase">{item.coin}</span>
              <span className="text-sm font-semibold">{item.network}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {address ? (
        <div className="lower-third space-y-3">
          {/* In full, never cut off, so the player can check every character. */}
          <div>
            <p
              id="crypto-address-label"
              className="text-sm font-semibold tracking-wide text-muted uppercase"
            >
              Your {chosen.coin} address
            </p>
            <div className="mt-2 flex items-start gap-2 rounded-sm border border-line bg-plate p-3">
              <output
                aria-labelledby="crypto-address-label"
                className="min-w-0 flex-1 font-mono text-sm break-all select-all"
              >
                {address}
              </output>
              <button
                type="button"
                aria-label="Copy address"
                onClick={() => {
                  void navigator.clipboard.writeText(address).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  );
                }}
                className="-m-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-sm text-muted hover:text-ink"
              >
                <CopyIcon aria-hidden weight="bold" className="size-5" />
              </button>
            </div>
          </div>
          <p role="status" className="text-sm text-muted">
            {copied === true && 'Address copied.'}
            {copied === false && 'Copying failed. Select the address and copy it.'}
          </p>
          <div className="flex gap-3 rounded-sm border border-amber/40 bg-amber/10 p-3 text-sm">
            <WarningIcon aria-hidden weight="fill" className="mt-0.5 size-5 shrink-0 text-amber" />
            <p>
              Send only <strong>{chosen.coin}</strong> on <strong>{chosen.network}</strong>. Coins
              sent on another network, or other coins, are lost. Deposits under ${chosen.minimumUsd}{' '}
              are held and not credited.
            </p>
          </div>
          <p className="text-sm text-muted">
            The address is yours and stays the same. Deposits are credited in naira, at the
            provider&apos;s rate, once the network confirms them.
          </p>
        </div>
      ) : (
        <Button
          variant="secondary"
          className="w-full"
          pendingLabel={reveal.pending && 'Getting your address…'}
          onClick={() => {
            if (!reveal.pending) reveal.run();
          }}
        >
          Show my {chosen.coin} address
        </Button>
      )}
      {reveal.error && <Notice tone="error">{reveal.error.message}</Notice>}
      {simulated && <SimulatedDeposit asset={asset} />}
    </div>
  );
}

/** Stands in for sending coins, when deposits are simulated. Never shown for a real provider. */
function SimulatedDeposit({ asset }: { asset: CryptoAsset }) {
  const router = useRouter();
  const [dollars, setDollars] = useState('25');
  const send = useAction(async () => {
    await simulateDeposit({ asset, amountUsd: dollars });
    router.refresh();
  });
  return (
    <form
      noValidate
      aria-label="Simulate a crypto deposit"
      className="space-y-3 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!send.pending) send.run();
      }}
    >
      <p className="text-sm text-muted">
        <strong className="text-amber">Simulated.</strong> No coins move. This stands in for sending
        coins, and credits test money at a sample rate of ₦1,500 to the dollar.
      </p>
      <TextField
        label="Dollars to send"
        inputMode="decimal"
        value={dollars}
        onChange={(event) => setDollars(event.target.value)}
      />
      <Button type="submit" variant="secondary" pendingLabel={send.pending && 'Sending…'}>
        Simulate a deposit
      </Button>
      {send.error && <Notice tone="error">{send.error.message}</Notice>}
    </form>
  );
}
