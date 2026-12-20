import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { CryptoAsset, CryptoAssetInfo } from '@betaway/contracts';
import { CryptoProvider, type ProviderEvent } from '../../application/crypto-provider.js';
import { ASSET_NAMES } from '../../domain/assets.js';
import type { CryptoDepositStatus, DepositReport } from '../../domain/crypto.js';
import { decimalText, multiply, scaled } from '../../domain/decimal.js';

const API = 'https://api.breet.io/v1';
const TIMEOUT_MS = 10_000;
/** Breet's list of assets changes rarely, and every address request needs it. */
const ASSETS_TTL_MS = 10 * 60_000;
const WALLET_PAGE_SIZE = 100;

/**
 * Breet's names for Betaway's assets. Sandbox assets live on test networks. Production is not
 * used yet: balances are test money, so no real coins may be credited. See `env.ts`.
 */
const IDENTIFIERS: Record<'sandbox', Record<CryptoAsset, string>> = {
  sandbox: {
    USDT_TRON: 'USDT_TRX_TEST2',
    USDT_BSC: 'USDT_BSC_TEST',
    USDC_SOLANA: 'SOL_USDC_JKVK',
  },
};
// For when production is allowed: USDT_TRON 'TRX_USDT_S2UZ', USDT_BSC 'USDT_BSC',
// USDC_SOLANA 'SOL_USDC_PTHX'. Breet says to check them against GET /trades/assets.

/** Breet's deposit statuses, in Betaway's terms. */
const STATUSES: Record<string, CryptoDepositStatus> = {
  'trade.pending': 'PENDING',
  'trade.completed': 'CREDITED',
  'trade.flagged': 'HELD',
  'trade.deleted': 'FAILED',
};

const assetsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      identifier: z.string(),
      minimum: z.number(),
      isActive: z.boolean().optional(),
    }),
  ),
});
const addressSchema = z.object({ data: z.object({ address: z.string().min(1) }) });
const walletsSchema = z.object({
  data: z.array(z.object({ label: z.string(), identifier: z.string(), address: z.string() })),
  meta: z.object({ hasNextPage: z.boolean() }).optional(),
});
const amount = z.union([z.number(), z.string()]).transform((value) => decimalText(value));
const tradeSchema = z.object({
  event: z.string(),
  id: z.string(),
  asset: z.string(),
  destinationAddress: z.string(),
  cryptoAmount: amount,
  amountCredited: amount.optional(),
  currency: z.string().optional(),
  /** Naira per dollar. */
  rate: amount.optional(),
  txHash: z.string().nullish(),
  eventTime: z.iso.datetime({ offset: true }),
});
const deactivatedSchema = z.object({
  event: z.literal('trade.address.deactivated'),
  asset: z.string(),
  address: z.string(),
});
const transactionSchema = z.object({
  data: z.object({ status: z.string(), address: z.string(), currency: z.string().optional() }),
});

/** Breet answered with an error. The message is Breet's, and never holds a key. */
export class BreetError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(`Breet ${status}: ${message}`);
  }
}

export interface BreetKeys {
  appId: string;
  appSecret: string;
  /** Breet sends it in the x-webhook-secret header of every webhook. */
  webhookSecret: string;
}

/**
 * Crypto deposits through Breet, in its sandbox. Each player gets one address per asset, labelled
 * with their user ID. Breet's webhooks carry no signature, only a shared secret, so a completed
 * deposit is also checked with Breet's API before it is credited.
 */
export class BreetCryptoProvider extends CryptoProvider {
  readonly name = 'breet';
  readonly simulated = false;
  private readonly environment = 'sandbox' as const;
  private cached: { at: number; assets: z.infer<typeof assetsSchema>['data'] } | null = null;

  constructor(
    private readonly keys: BreetKeys,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly clock: () => number = Date.now,
  ) {
    super();
  }

  async assets(): Promise<CryptoAssetInfo[]> {
    const listed = await this.listAssets();
    return Object.entries(IDENTIFIERS[this.environment]).flatMap(([asset, identifier]) => {
      const found = listed.find((item) => item.identifier === identifier);
      if (!found || found.isActive === false) return [];
      const ours = asset as CryptoAsset;
      return [{ asset: ours, ...ASSET_NAMES[ours], minimumUsd: decimalText(found.minimum) }];
    });
  }

  async address(userId: string, asset: CryptoAsset): Promise<{ address: string }> {
    const identifier = IDENTIFIERS[this.environment][asset];
    const found = (await this.listAssets()).find((item) => item.identifier === identifier);
    if (!found) throw new Error(`Breet does not list ${identifier}`);
    try {
      const { data } = addressSchema.parse(
        await this.request(`/trades/sell/assets/${encodeURIComponent(found.id)}/generate-address`, {
          method: 'POST',
          body: JSON.stringify({ label: userId }),
        }),
      );
      return { address: data.address };
    } catch (error) {
      // An earlier request made it, and its answer was lost. Breet has no search, so look.
      if (
        error instanceof BreetError &&
        error.status === 400 &&
        /already exists/i.test(error.message)
      ) {
        return { address: await this.findAddress(userId, identifier) };
      }
      throw error;
    }
  }

  async readWebhook(
    headers: Record<string, string | string[] | undefined>,
    body: Buffer,
  ): Promise<ProviderEvent | null> {
    const secret = headers['x-webhook-secret'];
    if (typeof secret !== 'string' || !sameSecret(secret, this.keys.webhookSecret)) return null;
    let json: unknown;
    try {
      json = JSON.parse(body.toString('utf8'));
    } catch {
      return null;
    }
    const deactivated = deactivatedSchema.safeParse(json);
    if (deactivated.success) {
      const asset = this.assetOf(deactivated.data.asset);
      return asset
        ? { kind: 'address-deactivated', asset, address: deactivated.data.address }
        : { kind: 'ignored' };
    }
    const trade = tradeSchema.safeParse(json);
    const status = trade.success ? STATUSES[trade.data.event] : undefined;
    if (!trade.success || !status) return { kind: 'ignored' };
    const asset = this.assetOf(trade.data.asset);
    if (!asset) return { kind: 'ignored' };
    const report: DepositReport = {
      ref: trade.data.id,
      asset,
      address: trade.data.destinationAddress,
      status,
      cryptoAmount: trade.data.cryptoAmount,
      credit: null,
      txHash: trade.data.txHash ?? null,
      reportedAt: new Date(trade.data.eventTime),
    };
    if (status === 'CREDITED') {
      await this.confirm(report);
      report.credit = creditOf(trade.data);
    }
    return { kind: 'deposit', report };
  }

  simulateDeposit(): null {
    return null;
  }

  /** Asks Breet whether it really completed this deposit, to the address it named. */
  private async confirm({ ref, address }: DepositReport): Promise<void> {
    const { data } = transactionSchema.parse(
      await this.request(`/trades/transactions/${encodeURIComponent(ref)}`, { method: 'GET' }),
    );
    if (data.status !== 'completed' || data.address !== address) {
      throw new Error(`Breet does not confirm deposit ${ref}`);
    }
  }

  private assetOf(identifier: string): CryptoAsset | null {
    const entry = Object.entries(IDENTIFIERS[this.environment]).find(([, id]) => id === identifier);
    return entry ? (entry[0] as CryptoAsset) : null;
  }

  private async findAddress(label: string, identifier: string): Promise<string> {
    for (let page = 1; ; page++) {
      const { data, meta } = walletsSchema.parse(
        await this.request(`/trades/wallets?page=${page}&size=${WALLET_PAGE_SIZE}`, {
          method: 'GET',
        }),
      );
      const wallet = data.find((item) => item.label === label && item.identifier === identifier);
      if (wallet) return wallet.address;
      if (!meta?.hasNextPage || data.length === 0) {
        throw new Error(`Breet has no ${identifier} wallet for this player`);
      }
    }
  }

  private async listAssets() {
    if (this.cached && this.clock() - this.cached.at < ASSETS_TTL_MS) return this.cached.assets;
    const { data } = assetsSchema.parse(await this.request('/trades/assets', { method: 'GET' }));
    this.cached = { at: this.clock(), assets: data };
    return data;
  }

  private async request(path: string, init: RequestInit): Promise<unknown> {
    const response = await this.fetchFn(`${API}${path}`, {
      ...init,
      headers: {
        'x-app-id': this.keys.appId,
        'x-app-secret': this.keys.appSecret,
        'X-Breet-Env': this.environment,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = z.object({ message: z.string() }).safeParse(body);
      throw new BreetError(response.status, message.success ? message.data.message : 'no message');
    }
    return body;
  }
}

/**
 * The naira to credit, in kobo. Breet credits its wallet in the currency set in its dashboard,
 * and reports the rate it used. Cedis are refused: Betaway's balances are naira.
 */
function creditOf({ amountCredited, currency, rate, id }: z.infer<typeof tradeSchema>): bigint {
  if (amountCredited === undefined) throw new Error(`Deposit ${id} has no credited amount`);
  switch (currency?.toUpperCase()) {
    case 'NGN':
      return scaled(amountCredited, 2);
    case 'USD':
      if (rate === undefined) throw new Error(`Deposit ${id} was credited in dollars with no rate`);
      return multiply(amountCredited, rate, 2);
    default:
      throw new Error(`Deposit ${id} was credited in ${currency ?? 'no currency'}`);
  }
}

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
