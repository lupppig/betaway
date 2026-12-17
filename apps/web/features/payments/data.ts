import 'server-only';
import { paymentSchema, paymentsSchema, type PaymentResponse } from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** Null when it does not exist or belongs to someone else. */
export async function getPayment(id: string): Promise<PaymentResponse | null> {
  const response = await fetchApi(`/payments/${encodeURIComponent(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading a payment failed with ${response.status}`);
  return paymentSchema.parse(await response.json());
}

/** Payments that wait for a result, oldest first. */
export async function getPendingPayments(): Promise<PaymentResponse[]> {
  const response = await fetchApi('/payments/pending');
  if (!response.ok) throw new Error(`Loading payments failed with ${response.status}`);
  return paymentsSchema.parse(await response.json());
}
