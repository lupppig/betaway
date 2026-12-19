import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { PaymentProvider, type Webhook } from '../../application/payment-provider.js';
import type { Payment, PaymentOutcome } from '../../domain/payment.js';

const API = 'https://api.paystack.co';
const TIMEOUT_MS = 10_000;
/**
 * A checkout nobody has paid after this long is treated as abandoned, and the deposit fails.
 * A deposit that fails moves no money, so this only clears the player's pending list.
 */
export const ABANDON_AFTER_MS = 24 * 60 * 60_000;

/** Players are sent to this address, so it must be Paystack's own checkout. */
const startedSchema = z.object({
  data: z.object({
    authorization_url: z.url({ protocol: /^https$/, hostname: /^checkout\.paystack\.com$/ }),
  }),
});
const verifiedSchema = z.object({
  data: z.object({ status: z.string(), amount: z.number(), currency: z.string() }),
});
const webhookSchema = z.object({ data: z.object({ reference: z.string().optional() }) });

/** Paystack answered with an error. The message is Paystack's, and never holds the key. */
export class PaystackError extends Error {
  constructor(
    readonly status: number,
    /** Paystack's error code, such as `transaction_not_found`. */
    readonly code: string | undefined,
    message: string,
  ) {
    super(`Paystack ${status}: ${message}`);
  }
}

/**
 * Deposits through Paystack's checkout. Withdrawals stay simulated, because Paystack lets a
 * business send money out only once it is registered. The key must be a test key, so no real
 * money moves: `env.ts` refuses a live one.
 */
export class PaystackPaymentProvider extends PaymentProvider {
  constructor(
    private readonly secretKey: string,
    private readonly webOrigin: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    super();
  }

  async start(payment: Payment, email: string): Promise<{ checkoutUrl: string }> {
    if (this.simulates(payment)) return { checkoutUrl: `/wallet/payments/${payment.id}` };
    const { data } = startedSchema.parse(
      await this.request('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({
          email,
          // Paystack takes kobo, as a string so that no amount loses precision.
          amount: payment.amount.toString(),
          currency: 'NGN',
          reference: payment.id,
          callback_url: `${this.webOrigin}/wallet/payments/${payment.id}`,
        }),
      }),
    );
    return { checkoutUrl: data.authorization_url };
  }

  simulates({ direction }: Payment): boolean {
    return direction === 'WITHDRAWAL';
  }

  async check(payment: Payment, now: Date): Promise<PaymentOutcome | null> {
    if (this.simulates(payment)) return null;
    const abandoned = now.getTime() - payment.createdAt.getTime() > ABANDON_AFTER_MS;
    let answer: unknown;
    try {
      answer = await this.request(`/transaction/verify/${encodeURIComponent(payment.id)}`);
    } catch (error) {
      // Paystack has no transaction with this reference: the checkout was never opened.
      if (error instanceof PaystackError && error.code === 'transaction_not_found') {
        return abandoned ? 'FAILED' : null;
      }
      throw error;
    }
    const { status, amount, currency } = verifiedSchema.parse(answer).data;
    if (status === 'success') {
      if (BigInt(amount) !== payment.amount || currency !== 'NGN') {
        // Never credit an amount that differs from the one asked for. Left pending for a person.
        throw new Error(`Paystack reports a different amount for payment ${payment.id}`);
      }
      return 'SUCCEEDED';
    }
    if (status === 'failed' || status === 'reversed') return 'FAILED';
    return abandoned ? 'FAILED' : null;
  }

  /** Paystack signs the exact body with HMAC-SHA512 and the secret key. */
  readWebhook(body: Buffer, signature: string | undefined): Webhook | null {
    if (!signature) return null;
    const expected = createHmac('sha512', this.secretKey).update(body).digest();
    const given = Buffer.from(signature, 'hex');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(body.toString('utf8'));
    } catch {
      return null;
    }
    const result = webhookSchema.safeParse(parsed);
    return { paymentId: (result.success && result.data.data.reference) || null };
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const response = await this.fetchFn(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = z.object({ message: z.string(), code: z.string().optional() }).safeParse(body);
      throw new PaystackError(
        response.status,
        error.success ? error.data.code : undefined,
        error.success ? error.data.message : 'no message',
      );
    }
    return body;
  }
}
