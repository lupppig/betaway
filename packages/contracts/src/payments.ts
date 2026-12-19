import { z } from 'zod';
import { amountSchema, MINOR_UNITS } from './wallet.js';

export const MIN_PAYMENT = 100 * MINOR_UNITS;
export const MAX_PAYMENT = 100_000 * MINOR_UNITS;

export const createPaymentSchema = z.object({
  /** Made by the client, so that sending a request again cannot pay twice. */
  id: z.uuid(),
  direction: z.enum(['DEPOSIT', 'WITHDRAWAL']),
  amount: amountSchema.min(MIN_PAYMENT).max(MAX_PAYMENT),
});

export const paymentSchema = z.object({
  id: z.uuid(),
  direction: createPaymentSchema.shape.direction,
  amount: amountSchema,
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED']),
  /** True when no payment company handles it, and the player chooses the result. */
  simulated: z.boolean(),
  /** The payment company's page for it, or Betaway's own page when it is simulated. */
  checkoutUrl: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const startedPaymentSchema = z.object({
  payment: paymentSchema,
  /** Where the player completes the payment. */
  checkoutUrl: z.string(),
});

export const paymentsSchema = z.array(paymentSchema);

/** Stands in for the payment company's answer, on a simulated payment only. */
export const simulatePaymentSchema = z.object({ outcome: z.enum(['SUCCEEDED', 'FAILED']) });

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type PaymentResponse = z.infer<typeof paymentSchema>;
export type StartedPaymentResponse = z.infer<typeof startedPaymentSchema>;
export type SimulatePaymentInput = z.infer<typeof simulatePaymentSchema>;
