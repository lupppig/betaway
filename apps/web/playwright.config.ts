import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const envFile = resolve(import.meta.dirname, '../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const ci = Boolean(process.env.CI);

// Locally this reuses a running `pnpm dev`. In CI it starts the production build.
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: ci,
  reporter: ci ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.WEB_ORIGIN,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 7'] },
  ],
  webServer: [
    {
      command: `pnpm --filter @betaway/api ${ci ? 'start' : 'dev'}`,
      url: `${process.env.API_URL}/health/ready`,
      reuseExistingServer: !ci,
    },
    {
      command: `pnpm --filter @betaway/web ${ci ? 'start' : 'dev'}`,
      url: process.env.WEB_ORIGIN,
      reuseExistingServer: !ci,
    },
  ],
});
