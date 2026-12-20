import { existsSync } from 'node:fs';

/**
 * Points the process at a separate database and Redis index on the development servers,
 * because the tests delete everything they find.
 */
export function useTestEnvironment(): void {
  const envFile = new URL('../../../../.env', import.meta.url);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  process.env.EMAIL_VERIFICATION = 'required';
  process.env.DATABASE_URL = withPath(process.env.DATABASE_URL, '/betaway_test');
  process.env.REDIS_URL = withPath(process.env.REDIS_URL, '/1');
}

function withPath(value: string | undefined, path: string): string {
  if (!value) throw new Error('Copy .env.example to .env before running the tests.');
  const url = new URL(value);
  url.pathname = path;
  return url.toString();
}
