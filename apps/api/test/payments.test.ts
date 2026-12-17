import { randomUUID } from 'node:crypto';
import {
  apiErrorSchema,
  paymentSchema,
  paymentsSchema,
  startedPaymentSchema,
  TEST_MONEY_GRANT,
  walletSchema,
  type CreatePaymentInput,
  type ErrorCode,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider } from '../src/modules/payments/application/payment-provider.js';
import { WalletService } from '../src/modules/wallet/application/wallet.service.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const AMOUNT = 250_000;

describe('payments with the simulated provider', () => {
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

  const input = (
    direction: CreatePaymentInput['direction'],
    amount = AMOUNT,
  ): CreatePaymentInput => ({ id: randomUUID(), direction, amount });
  const start = (user: SignedInUser, body: CreatePaymentInput) => user.post('/payments', body);
  const simulate = (user: SignedInUser, id: string, outcome: 'SUCCEEDED' | 'FAILED') =>
    user.post(`/payments/${id}/simulation`, { outcome });
  const available = async (user: SignedInUser) =>
    walletSchema.parse((await user.get('/wallet').expect(200)).body).available;
  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  }

  it('adds a deposit only once it succeeds, however often the result arrives', async () => {
    const body = input('DEPOSIT');
    const { payment, checkoutUrl } = startedPaymentSchema.parse(
      (await start(ada, body).expect(201)).body,
    );
    expect(payment).toMatchObject({ id: body.id, status: 'PENDING', amount: AMOUNT });
    expect(checkoutUrl).toBe(`/wallet/payments/${body.id}`);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT);
    expect(paymentsSchema.parse((await ada.get('/payments/pending')).body)).toHaveLength(1);

    await Promise.all(
      Array.from({ length: 5 }, () => simulate(ada, body.id, 'SUCCEEDED').expect(200)),
    );
    // The first result stands.
    const late = await simulate(ada, body.id, 'FAILED').expect(200);
    expect(paymentSchema.parse(late.body).status).toBe('SUCCEEDED');
    expect(await available(ada)).toBe(TEST_MONEY_GRANT + AMOUNT);
    expect(paymentsSchema.parse((await ada.get('/payments/pending')).body)).toEqual([]);
  });

  it('adds nothing for a failed deposit', async () => {
    const body = input('DEPOSIT');
    await start(ada, body).expect(201);
    await simulate(ada, body.id, 'FAILED').expect(200);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT);
  });

  it('takes a withdrawal at once, and returns it if it fails', async () => {
    const sent = input('WITHDRAWAL');
    await start(ada, sent).expect(201);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - AMOUNT);
    await simulate(ada, sent.id, 'SUCCEEDED').expect(200);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - AMOUNT);

    const refused = input('WITHDRAWAL');
    await start(ada, refused).expect(201);
    await Promise.all(Array.from({ length: 3 }, () => simulate(ada, refused.id, 'FAILED')));
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - AMOUNT);
  });

  it('never withdraws more than the player has', async () => {
    const responses = await Promise.all(
      Array.from({ length: 4 }, () => start(ada, input('WITHDRAWAL', 600_000))),
    );
    expect(responses.map(({ status }) => status).toSorted()).toEqual([201, 409, 409, 409]);
    for (const response of responses) {
      if (response.status === 409) expectError(response, 409, 'INSUFFICIENT_FUNDS');
    }
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - 600_000);
    // A refused withdrawal leaves no payment behind.
    expect(await app.database.payment.count()).toBe(1);
  });

  it('starts one payment when the same request arrives several times', async () => {
    const body = input('WITHDRAWAL');
    const responses = await Promise.all(Array.from({ length: 4 }, () => start(ada, body)));
    expect(responses.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - AMOUNT);
    expectError(await start(ada, { ...body, amount: AMOUNT + 100 }), 409, 'PAYMENT_ID_USED');
    expectError(await start(tunde, body), 409, 'PAYMENT_ID_USED');
    expect(await available(tunde)).toBe(TEST_MONEY_GRANT);
  });

  it('lets a player continue after the provider was unreachable', async () => {
    const spy = vi
      .spyOn(app.get(PaymentProvider), 'start')
      .mockRejectedValueOnce(new Error('unreachable'));
    const body = input('WITHDRAWAL');
    await start(ada, body).expect(500);
    await start(ada, body).expect(201);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT - AMOUNT);
    spy.mockRestore();
  });

  it('keeps a payment pending if its money cannot be moved', async () => {
    const body = input('DEPOSIT');
    await start(ada, body).expect(201);
    const spy = vi
      .spyOn(app.get(WalletService), 'deposit')
      .mockRejectedValueOnce(new Error('broken'));
    await simulate(ada, body.id, 'SUCCEEDED').expect(500);
    expect(paymentSchema.parse((await ada.get(`/payments/${body.id}`)).body).status).toBe(
      'PENDING',
    );
    spy.mockRestore();
    await simulate(ada, body.id, 'SUCCEEDED').expect(200);
    expect(await available(ada)).toBe(TEST_MONEY_GRANT + AMOUNT);
  });

  it('lists waiting payments from the oldest, so that none stays out of reach', async () => {
    const [first, second] = [input('DEPOSIT'), input('WITHDRAWAL')];
    for (const body of [first, second]) await start(ada, body).expect(201);
    const pending = paymentsSchema.parse((await ada.get('/payments/pending')).body);
    expect(pending.map(({ id }) => id)).toEqual([first.id, second.id]);
  });

  it('keeps payments private, and checks amounts', async () => {
    const body = input('DEPOSIT');
    await start(ada, body).expect(201);
    expectError(await tunde.get(`/payments/${body.id}`), 404, 'PAYMENT_NOT_FOUND');
    expectError(await simulate(tunde, body.id, 'SUCCEEDED'), 404, 'PAYMENT_NOT_FOUND');
    expectError(await ada.get('/payments/nonsense'), 404, 'PAYMENT_NOT_FOUND');
    expect(paymentsSchema.parse((await tunde.get('/payments/pending')).body)).toEqual([]);
    await app.http().get('/payments/pending').expect(401);
    for (const amount of [0, -AMOUNT, 9_999, 10_000_001, 10_000.5]) {
      expectError(await start(ada, input('DEPOSIT', amount)), 400, 'VALIDATION_FAILED');
    }
  });
});
