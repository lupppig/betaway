import {
  paymentSchema,
  startedPaymentSchema,
  type CreatePaymentInput,
  type PaymentResponse,
  type SimulatePaymentInput,
  type StartedPaymentResponse,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const startPayment = (body: CreatePaymentInput): Promise<StartedPaymentResponse> =>
  apiRequest('/payments', { method: 'POST', body, schema: startedPaymentSchema });

/** Plays the part of the payment company. */
export const simulatePayment = (id: string, body: SimulatePaymentInput): Promise<PaymentResponse> =>
  apiRequest(`/payments/${id}/simulation`, { method: 'POST', body, schema: paymentSchema });
