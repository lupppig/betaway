import { createHmac, randomUUID } from 'node:crypto';
import {
  apiErrorSchema,
  paymentSchema,
  startedPaymentSchema,
  TEST_MONEY_GRANT,
  walletSchema,
  type CreatePaymentInput,
} from '@betaway/contracts';
import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentsService } from '../src/modules/payments/application/payments.service.js';
import {
  ABANDON_AFTER_MS,
  PaystackPaymentProvider,
} from '../src/modules/payments/infrastructure/paystack/paystack-payment-provider.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const KEY = 'sk_test_fake';
const WEB = 'http://localhost:3100';
const AMOUNT = 250_000;

interface Transaction {
  status: string;
  amount: number;
  currency: string;
  email: string;
}

/** Answers like Paystack's API, from memory. */
class FakePaystack {
  readonly transactions = new Map<string, Transaction>();
  initialized = 0;

  readonly fetch: typeof fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    if (headers.get('authorization') !== `Bearer ${KEY}`) {
      return reply(401, { status: false, message: 'Invalid key' });
    }
    if (url.pathname === '/transaction/initialize') {
      const body = JSON.parse(init?.body as string) as Record<string, string>;
      this.initialized += 1;
      if (this.transactions.has(body.reference!)) {
        return reply(400, { status: false, message: 'Duplicate Transaction Reference' });
      }
      this.transactions.set(body.reference!, {
        status: 'abandoned',
        amount: Number(body.amount),
        currency: body.currency!,
        email: body.email!,
      });
      return reply(200, {
        status: true,
        data: { authorization_url: `https://checkout.paystack.com/${this.initialized}` },
      });
    }
    const verified = /^\/transaction\/verify\/(.+)$/.exec(url.pathname);
    const transaction = verified && this.transactions.get(decodeURIComponent(verified[1]!));
    if (transaction) return reply(200, { status: true, data: transaction });
    return reply(400, {
      status: false,
      message: 'Transaction reference not found.',
      code: 'transaction_not_found',
    });
  };

  pay(reference: string, status = 'success') {
    this.transactions.get(reference)!.status = status;
  }
}

const reply = (status: number, body: object) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('deposits through Paystack', () => {
  const paystack = new FakePaystack();
  let app: TestApp;
  let ada: SignedInUser;

  beforeAll(async () => {
    app = await startTestApp({
      payments: new PaystackPaymentProvider(KEY, WEB, paystack.fetch),
    });
  });
  beforeEach(async () => {
    await app.reset();
    paystack.transactions.clear();
    paystack.initialized = 0;
    ada = await createSignedInUser(app, 'ada');
  });
  afterAll(() => app.close());

  const input = (direction: CreatePaymentInput['direction']): CreatePaymentInput => ({
    id: randomUUID(),
    direction,
    amount: AMOUNT,
  });
  const available = async () =>
    walletSchema.parse((await ada.get('/wallet').expect(200)).body).available;
  const status = async (id: string) =>
    paymentSchema.parse((await ada.get(`/payments/${id}`).expect(200)).body).status;
  const webhook = (body: object, key = KEY) => {
    const text = JSON.stringify(body);
    return app
      .http()
      .post('/payments/paystack/webhooks')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', createHmac('sha512', key).update(text).digest('hex'))
      .send(text);
  };
  const later = (milliseconds: number) => new Date(Date.now() + milliseconds);

  it('sends the player to Paystack, and credits the deposit once Paystack confirms it', async () => {
    const body = input('DEPOSIT');
    const started = startedPaymentSchema.parse((await ada.post('/payments', body)).body);
    expect(started.checkoutUrl).toBe('https://checkout.paystack.com/1');
    expect(started.payment).toMatchObject({ simulated: false, checkoutUrl: started.checkoutUrl });
    expect(paystack.transactions.get(body.id)).toEqual({
      status: 'abandoned',
      amount: AMOUNT,
      currency: 'NGN',
      email: 'ada@example.com',
    });

    // A retry reopens the same checkout instead of asking Paystack for a second one.
    const again = startedPaymentSchema.parse((await ada.post('/payments', body)).body);
    expect(again.checkoutUrl).toBe(started.checkoutUrl);
    expect(paystack.initialized).toBe(1);

    // The player cannot decide the result of a payment that Paystack handles.
    const refused = await ada.post(`/payments/${body.id}/simulation`, { outcome: 'SUCCEEDED' });
    expect(refused.status).toBe(409);
    expect(apiErrorSchema.parse(refused.body).code).toBe('PAYMENT_NOT_SIMULATED');

    expect(await status(body.id)).toBe('PENDING');
    expect(await available()).toBe(TEST_MONEY_GRANT);
    paystack.pay(body.id);
    // Coming back from the checkout loads the payment, which asks Paystack.
    expect(await status(body.id)).toBe('SUCCEEDED');
    expect(await status(body.id)).toBe('SUCCEEDED');
    expect(await available()).toBe(TEST_MONEY_GRANT + AMOUNT);
  });

  it('trusts a webhook only for its signature, and asks Paystack for the result', async () => {
    const body = input('DEPOSIT');
    await ada.post('/payments', body).expect(201);
    const claim = { event: 'charge.success', data: { reference: body.id, status: 'success' } };

    await webhook(claim, 'sk_test_someone_else').expect(401);
    await app.http().post('/payments/paystack/webhooks').send(claim).expect(401);
    // Signed, but Paystack itself says the checkout was not paid.
    await webhook(claim).expect(200);
    expect(await available()).toBe(TEST_MONEY_GRANT);

    paystack.pay(body.id);
    await Promise.all(Array.from({ length: 3 }, () => webhook(claim).expect(200)));
    expect(await available()).toBe(TEST_MONEY_GRANT + AMOUNT);
    // Events about other things, such as transfers, are accepted and ignored.
    await webhook({ event: 'transfer.success', data: { reference: 'not-a-payment' } }).expect(200);
  });

  it('never credits an amount other than the one asked for', async () => {
    const body = input('DEPOSIT');
    await ada.post('/payments', body).expect(201);
    paystack.transactions.get(body.id)!.amount = AMOUNT * 10;
    paystack.pay(body.id);
    expect(await status(body.id)).toBe('PENDING');
    await app.get(PaymentsService).checkPending(later(120_000));
    expect(await available()).toBe(TEST_MONEY_GRANT);
    expect((await app.database.payment.findUniqueOrThrow({ where: { id: body.id } })).status).toBe(
      'PENDING',
    );
  });

  it('ends deposits whose webhook was lost, and fails checkouts nobody paid', async () => {
    const [paid, declined, waiting, unopened] = [1, 2, 3, 4].map(() => input('DEPOSIT'));
    for (const body of [paid, declined, waiting, unopened]) {
      await ada.post('/payments', body).expect(201);
    }
    paystack.pay(paid!.id);
    paystack.pay(declined!.id, 'failed');
    paystack.transactions.delete(unopened!.id);
    const payments = app.get(PaymentsService);

    // Too new: the player may still be at the checkout.
    await payments.checkPending(new Date());
    expect(await available()).toBe(TEST_MONEY_GRANT);

    await payments.checkPending(later(120_000));
    expect(await available()).toBe(TEST_MONEY_GRANT + AMOUNT);
    const statuses = async () =>
      Object.fromEntries(
        (await app.database.payment.findMany()).map(({ id, status }) => [id, status]),
      );
    expect(await statuses()).toEqual({
      [paid!.id]: 'SUCCEEDED',
      [declined!.id]: 'FAILED',
      [waiting!.id]: 'PENDING',
      [unopened!.id]: 'PENDING',
    });

    await payments.checkPending(later(ABANDON_AFTER_MS + 120_000));
    expect(await statuses()).toMatchObject({
      [waiting!.id]: 'FAILED',
      [unopened!.id]: 'FAILED',
    });
    expect(await available()).toBe(TEST_MONEY_GRANT + AMOUNT);

    // Paid after Betaway gave up: a person is told, and the wallet is not changed.
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    paystack.pay(waiting!.id);
    await webhook({ event: 'charge.success', data: { reference: waiting!.id } }).expect(200);
    expect(logged).toHaveBeenCalledWith(
      `Payment ${waiting!.id} was paid after it failed. Credit or refund it by hand.`,
    );
    logged.mockRestore();
    expect(await available()).toBe(TEST_MONEY_GRANT + AMOUNT);
  });

  it('keeps withdrawals simulated, because Paystack cannot send money out yet', async () => {
    const body = input('WITHDRAWAL');
    const started = startedPaymentSchema.parse((await ada.post('/payments', body)).body);
    expect(started.checkoutUrl).toBe(`/wallet/payments/${body.id}`);
    expect(started.payment.simulated).toBe(true);
    expect(paystack.initialized).toBe(0);
    await ada.post(`/payments/${body.id}/simulation`, { outcome: 'SUCCEEDED' }).expect(200);
    expect(await available()).toBe(TEST_MONEY_GRANT - AMOUNT);
  });
});
