import { readinessReportSchema, type ReadinessReport } from '@betaway/contracts';
import { connection } from 'next/server';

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
    <main>
      <h1>Betaway</h1>
      <p>Development environment status</p>
      <ul>
        <li>API: {readiness ? 'up' : 'unreachable'}</li>
        <li>Database: {readiness?.dependencies.database ?? 'unknown'}</li>
        <li>Redis: {readiness?.dependencies.redis ?? 'unknown'}</li>
      </ul>
    </main>
  );
}
