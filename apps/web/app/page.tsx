import { readinessReportSchema, type ReadinessReport } from '@betaway/contracts';
import { connection } from 'next/server';
import { TextLink } from '@/components/text-link';

async function getReadiness(): Promise<ReadinessReport | null> {
  try {
    const url = new URL('/health/ready', process.env.API_URL);
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5_000) });
    return readinessReportSchema.parse(await response.json());
  } catch {
    return null;
  }
}

// Development placeholder. The landing page arrives with the design system.
export default async function Page() {
  await connection();
  const readiness = await getReadiness();

  return (
    <main className="mx-auto max-w-md space-y-6 px-6 py-16">
      <h1 className="text-3xl font-semibold">Betaway</h1>
      <nav className="flex gap-6">
        <TextLink href="/register">Create an account</TextLink>
        <TextLink href="/sign-in">Sign in</TextLink>
      </nav>
      <section className="border-t border-line pt-6 text-muted">
        <h2 className="text-ink">Development environment status</h2>
        <ul className="mt-2">
          <li>API: {readiness ? 'up' : 'unreachable'}</li>
          <li>Database: {readiness?.dependencies.database ?? 'unknown'}</li>
          <li>Redis: {readiness?.dependencies.redis ?? 'unknown'}</li>
        </ul>
      </section>
    </main>
  );
}
