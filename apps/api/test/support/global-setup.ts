import { execFileSync } from 'node:child_process';
import { useTestEnvironment } from './test-environment.js';

/** Creates the test database if needed and applies the migrations. */
export default function setup(): void {
  useTestEnvironment();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'pipe' });
}
