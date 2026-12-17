import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAccount } from '@/features/accounts/session';
import { SimulatedCheckout } from '@/features/payments/components/simulated-checkout';
import { getPayment } from '@/features/payments/data';

export const metadata: Metadata = { title: 'Simulated payment' };

export default async function PaymentPage({ params }: PageProps<'/wallet/payments/[id]'>) {
  await requireAccount();
  const payment = await getPayment((await params).id);
  if (!payment) notFound();
  return (
    <main className="mx-auto max-w-lg px-6 py-10 sm:px-12 lg:py-14">
      <h1 className="mb-8 text-4xl font-bold tracking-tight">Simulated payment</h1>
      <SimulatedCheckout payment={payment} />
    </main>
  );
}
