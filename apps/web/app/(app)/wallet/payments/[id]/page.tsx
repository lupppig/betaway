import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAccount } from '@/features/accounts/session';
import { PaystackPayment } from '@/features/payments/components/paystack-payment';
import { SimulatedCheckout } from '@/features/payments/components/simulated-checkout';
import { getPayment } from '@/features/payments/data';

export const metadata: Metadata = { title: 'Payment' };

export default async function PaymentPage({ params }: PageProps<'/wallet/payments/[id]'>) {
  await requireAccount();
  const payment = await getPayment((await params).id);
  if (!payment) notFound();
  return (
    <main className="max-w-lg px-4 py-5 sm:px-6">
      <h1 className="mb-8 text-2xl font-extrabold tracking-tight">
        {payment.simulated ? 'Simulated payment' : 'Paystack deposit'}
      </h1>
      {payment.simulated ? (
        <SimulatedCheckout payment={payment} />
      ) : (
        <PaystackPayment payment={payment} />
      )}
    </main>
  );
}
