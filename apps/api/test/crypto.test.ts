import {
  apiErrorSchema,
  cryptoAddressSchema,
  cryptoAssetsSchema,
  cryptoDepositsSchema,
  TEST_MONEY_GRANT,
  walletSchema,
  type CryptoAsset,
} from '@betaway/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BreetCryptoProvider } from '../src/modules/crypto/infrastructure/breet/breet-crypto-provider.js';
import { multiply, scaled } from '../src/modules/crypto/domain/decimal.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const KEYS = { appId: 'app', appSecret: 'secret', webhookSecret: 'breet_whsec_test' };

describe('exact amounts', () => {
  it('reads decimals without floats, rounding down', () => {
    expect(scaled('20.88', 2)).toBe(2088n);
    expect(scaled('0.1', 2)).toBe(10n);
    expect(scaled('156000', 2)).toBe(15_600_000n);
    expect(scaled('1.239', 2)).toBe(123n);
    // 0.1 + 0.2 is 0.30000000000000004 as a float, but providers send each amount on its own.
    expect(multiply('21.379427842514175', '1600', 2)).toBe(3_420_708n);
    expect(multiply('25.5', '1500', 2)).toBe(3_825_000n);
    expect(() => scaled('-1', 2)).toThrow();
    expect(() => scaled('1e5', 2)).toThrow();
  });
});

describe('crypto deposits, simulated', () => {
  let app: TestApp;
  let ada: SignedInUser, tunde: SignedInUser;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
  });
  afterAll(() => app.close());

  const addressOf = async (user: SignedInUser, asset: CryptoAsset) =>
    cryptoAddressSchema.parse((await user.post('/crypto/addresses', { asset }).expect(200)).body)
      .address;

  it('lists the coins it takes, and says they are simulated', async () => {
    const { body } = await app.http().get('/crypto/assets').expect(200);
    const assets = cryptoAssetsSchema.parse(body);
    expect(assets).toMatchObject({ enabled: true, simulated: true });
    expect(assets.assets.map(({ asset }) => asset)).toEqual([
      'USDT_TRON',
      'USDT_BSC',
      'USDC_SOLANA',
    ]);
  });

  it('gives each player their own address, the same one every time', async () => {
    const first = await addressOf(ada, 'USDT_TRON');
    expect(await addressOf(ada, 'USDT_TRON')).toBe(first);
    expect(await addressOf(tunde, 'USDT_TRON')).not.toBe(first);
    expect(await addressOf(ada, 'USDT_BSC')).not.toBe(first);
    await app.http().post('/crypto/addresses').send({ asset: 'USDT_TRON' }).expect(401);
    expect((await ada.post('/crypto/addresses', { asset: 'DOGE' })).status).toBe(400);
  });

  it('credits a simulated deposit in naira, once, and keeps the books balanced', async () => {
    await ada
      .post('/crypto/deposits/simulation', { asset: 'USDT_TRON', amountUsd: '25.50' })
      .expect(204);
    // A sample rate of ₦1,500 to the dollar.
    const wallet = walletSchema.parse((await ada.get('/wallet').expect(200)).body);
    expect(wallet.available).toBe(TEST_MONEY_GRANT + 3_825_000);
    const deposits = cryptoDepositsSchema.parse(
      (await ada.get('/crypto/deposits').expect(200)).body,
    );
    expect(deposits).toEqual([
      expect.objectContaining({
        asset: 'USDT_TRON',
        cryptoAmount: '25.5',
        status: 'CREDITED',
        credited: 3_825_000,
      }),
    ]);
    expect(cryptoDepositsSchema.parse((await tunde.get('/crypto/deposits')).body)).toEqual([]);
    const { _sum } = await app.database.ledgerAccount.aggregate({ _sum: { balance: true } });
    expect(_sum.balance).toBe(0n);
  });
});

interface Trade {
  status: string;
  address: string;
}

/** Answers like Breet's API, from memory. */
class FakeBreet {
  readonly wallets: { label: string; identifier: string; address: string }[] = [];
  readonly trades = new Map<string, Trade>();
  /** Set to lose the answer to the next generate-address request. */
  loseNextAnswer = false;

  readonly fetch: typeof fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    if (headers.get('x-app-id') !== KEYS.appId || headers.get('x-app-secret') !== KEYS.appSecret) {
      return reply(401, { success: false, message: 'invalid credentials' });
    }
    if (headers.get('x-breet-env') !== 'sandbox') return reply(400, { message: 'invalid env' });
    const path = url.pathname.replace(/^\/v1/, '');
    if (path === '/trades/assets') {
      return reply(200, {
        data: [
          { id: 'a-trx', identifier: 'USDT_TRX_TEST2', minimum: 10, isActive: true },
          { id: 'a-bsc', identifier: 'USDT_BSC_TEST', minimum: 5, isActive: true },
          { id: 'a-sol', identifier: 'SOL_USDC_JKVK', minimum: 5, isActive: false },
          { id: 'a-btc', identifier: 'BTC_TEST', minimum: 2, isActive: true },
        ],
      });
    }
    const generate = /^\/trades\/sell\/assets\/(.+)\/generate-address$/.exec(path);
    if (generate) {
      const identifier = { 'a-trx': 'USDT_TRX_TEST2', 'a-bsc': 'USDT_BSC_TEST' }[generate[1]!]!;
      const { label } = JSON.parse(init?.body as string) as { label: string };
      if (this.wallets.some((w) => w.label === label && w.identifier === identifier)) {
        return reply(400, { success: false, message: `${label} already exists in your wallets` });
      }
      const address = `T${this.wallets.length}${label.slice(0, 8)}`;
      this.wallets.push({ label, identifier, address });
      if (this.loseNextAnswer) {
        this.loseNextAnswer = false;
        return Promise.reject(new Error('socket hang up'));
      }
      return reply(201, { data: { id: `w${this.wallets.length}`, address } });
    }
    if (path === '/trades/wallets') {
      const page = Number(url.searchParams.get('page'));
      return reply(200, {
        data: page === 1 ? this.wallets : [],
        meta: { hasNextPage: false },
      });
    }
    const trade = /^\/trades\/transactions\/(.+)$/.exec(path);
    if (trade) {
      const found = this.trades.get(trade[1]!);
      return found
        ? reply(200, { data: { ...found, currency: 'ngn' } })
        : reply(404, { message: 'not found' });
    }
    return reply(404, { message: 'no route' });
  };
}

function reply(status: number, body: object): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );
}

describe('crypto deposits through Breet', () => {
  let app: TestApp;
  let breet: FakeBreet;
  let ada: SignedInUser;
  let address: string;
  let clock = 0;

  beforeAll(async () => {
    breet = new FakeBreet();
    app = await startTestApp({ crypto: new BreetCryptoProvider(KEYS, breet.fetch, () => clock) });
  });
  beforeEach(async () => {
    await app.reset();
    breet.wallets.length = 0;
    breet.trades.clear();
    clock += 3_600_000;
    ada = await createSignedInUser(app, 'ada');
    address = cryptoAddressSchema.parse(
      (await ada.post('/crypto/addresses', { asset: 'USDT_TRON' }).expect(200)).body,
    ).address;
  });
  afterAll(() => app.close());

  let seconds = 0;
  const send = (body: object, secret = KEYS.webhookSecret) =>
    app
      .http()
      .post('/crypto/webhooks/breet')
      .set('x-webhook-secret', secret)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify(body));
  const trade = (event: string, extra: object = {}) => {
    seconds += 1;
    return {
      event,
      eventId: `e${seconds}`,
      eventTime: new Date(Date.UTC(2026, 11, 20, 12, 0, seconds)).toISOString(),
      id: 't1',
      asset: 'USDT_TRX_TEST2',
      destinationAddress: address,
      destinationDescription: ada.id,
      cryptoAmount: 20,
      amountInUSD: 20,
      status: event.replace('trade.', ''),
      txHash: '0xabc',
      ...extra,
    };
  };
  const available = async () => walletSchema.parse((await ada.get('/wallet')).body).available;
  const deposits = async () => cryptoDepositsSchema.parse((await ada.get('/crypto/deposits')).body);

  it('lists only the active assets Betaway offers, with Breet minimums', async () => {
    const assets = cryptoAssetsSchema.parse((await app.http().get('/crypto/assets')).body);
    expect(assets).toEqual({
      enabled: true,
      simulated: false,
      assets: [
        { asset: 'USDT_TRON', coin: 'USDT', network: 'Tron (TRC20)', minimumUsd: '10' },
        { asset: 'USDT_BSC', coin: 'USDT', network: 'BNB Smart Chain (BEP20)', minimumUsd: '5' },
      ],
    });
  });

  it('labels the address with the player, and finds it again when an answer was lost', async () => {
    expect(breet.wallets).toEqual([{ label: ada.id, identifier: 'USDT_TRX_TEST2', address }]);
    breet.loseNextAnswer = true;
    expect((await ada.post('/crypto/addresses', { asset: 'USDT_BSC' })).status).toBe(502);
    const again = cryptoAddressSchema.parse(
      (await ada.post('/crypto/addresses', { asset: 'USDT_BSC' }).expect(200)).body,
    );
    expect(breet.wallets.filter(({ identifier }) => identifier === 'USDT_BSC_TEST')).toEqual([
      { label: ada.id, identifier: 'USDT_BSC_TEST', address: again.address },
    ]);
  });

  it('refuses webhooks without the secret, and at another provider name', async () => {
    await send(trade('trade.pending'), 'wrong').expect(401);
    await app.http().post('/crypto/webhooks/simulated').send({}).expect(404);
    expect(await deposits()).toEqual([]);
  });

  it('shows a pending deposit, then credits it once, however often Breet reports it', async () => {
    await send(trade('trade.pending')).expect(200);
    expect(await deposits()).toEqual([
      expect.objectContaining({ status: 'PENDING', credited: null }),
    ]);
    expect(await available()).toBe(TEST_MONEY_GRANT);

    breet.trades.set('t1', { status: 'completed', address });
    const completed = trade('trade.completed', { amountCredited: 31_250.5, currency: 'NGN' });
    const sent = await Promise.all([1, 2, 3].map(() => send(completed)));
    expect(sent.map(({ status }) => status)).toEqual([200, 200, 200]);
    // A pending report sent before the completed one, arriving after it, changes nothing.
    await send({ ...trade('trade.pending'), eventTime: '2026-12-20T11:00:00.000Z' }).expect(200);

    expect(await available()).toBe(TEST_MONEY_GRANT + 3_125_050);
    expect(await deposits()).toEqual([
      expect.objectContaining({ status: 'CREDITED', credited: 3_125_050, txHash: '0xabc' }),
    ]);
    const { _sum } = await app.database.ledgerAccount.aggregate({ _sum: { balance: true } });
    expect(_sum.balance).toBe(0n);
  });

  it('converts dollars at the rate Breet reports', async () => {
    breet.trades.set('t1', { status: 'completed', address });
    await send(
      trade('trade.completed', { amountCredited: 20.88, currency: 'USD', rate: 1600 }),
    ).expect(200);
    expect(await available()).toBe(TEST_MONEY_GRANT + 3_340_800);
  });

  it('credits nothing that Breet does not confirm', async () => {
    const completed = trade('trade.completed', { amountCredited: 1000, currency: 'NGN' });
    // Breet has no such completed trade, so the webhook fails and Breet sends it again later.
    expect((await send(completed)).status).toBe(500);
    breet.trades.set('t1', { status: 'completed', address: 'Tsomeone-else' });
    expect((await send(completed)).status).toBe(500);
    breet.trades.set('t1', { status: 'pending', address });
    expect((await send(completed)).status).toBe(500);
    expect(await available()).toBe(TEST_MONEY_GRANT);
  });

  it('holds a deposit under review, credits it when cleared, and never after it failed', async () => {
    await send(trade('trade.flagged')).expect(200);
    expect(await deposits()).toEqual([expect.objectContaining({ status: 'HELD' })]);
    breet.trades.set('t1', { status: 'completed', address });
    await send(trade('trade.completed', { amountCredited: 500, currency: 'NGN' })).expect(200);
    expect(await available()).toBe(TEST_MONEY_GRANT + 50_000);

    const other = { id: 't2' };
    await send(trade('trade.deleted', other)).expect(200);
    breet.trades.set('t2', { status: 'completed', address });
    await send(trade('trade.completed', { ...other, amountCredited: 500, currency: 'NGN' })).expect(
      200,
    );
    expect(await available()).toBe(TEST_MONEY_GRANT + 50_000);
  });

  it('stops showing an address that Breet deactivated', async () => {
    await send({
      event: 'trade.address.deactivated',
      eventId: 'd1',
      eventTime: new Date().toISOString(),
      id: 'w1',
      address,
      asset: 'USDT_TRX_TEST2',
      label: ada.id,
      reason: 'Exposure to risk',
    }).expect(200);
    const refused = await ada.post('/crypto/addresses', { asset: 'USDT_TRON' });
    expect(refused.status).toBe(502);
    expect(apiErrorSchema.parse(refused.body).code).toBe('CRYPTO_PROVIDER_FAILED');
  });

  it('refuses to simulate a deposit', async () => {
    const refused = await ada.post('/crypto/deposits/simulation', {
      asset: 'USDT_TRON',
      amountUsd: '10',
    });
    expect(refused.status).toBe(409);
  });
});
