// Used by `pnpm dev`. The website starts faster than the API, and its pages fail until the
// API answers, so this holds the website back.
import { existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const TIMEOUT_MS = 60_000;

const envFile = new URL('../../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const url = new URL('/health/live', process.env.API_URL);

async function isUp() {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2_000) })).ok;
  } catch {
    return false;
  }
}

const deadline = Date.now() + TIMEOUT_MS;
if (!(await isUp())) console.log(`Waiting for the API at ${url.origin}…`);
while (!(await isUp())) {
  if (Date.now() > deadline) {
    console.warn('The API has not started. Pages will fail until it does. Check its output above.');
    break;
  }
  await sleep(250);
}
