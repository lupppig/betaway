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
    launchOptions: {
      args: [
        // A moving test picture and a beep instead of a real camera and microphone.
        '--use-fake-device-for-media-stream',
        // Answers "Allow", because headless Chromium cannot show the permission prompt.
        '--use-fake-ui-for-media-stream',
      ],
    },
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 7'] },
  ],
  webServer: [
    {
      // The API with football from test fixtures instead of Sportmonks, on its own database.
      // See apps/api/e2e/server.mjs. A running `pnpm dev` API is used instead, and has no
      // fixtures. The tests choose payment results on the simulated checkout, which Paystack
      // replaces.
      command: 'pnpm --filter @betaway/api e2e:server',
      env: { PAYSTACK_SECRET_KEY: '' },
      url: `${process.env.API_URL}/health/ready`,
      timeout: 180_000,
      reuseExistingServer: !ci,
    },
    {
      command: `pnpm --filter @betaway/web ${ci ? 'start' : 'dev'}`,
      url: process.env.WEB_ORIGIN,
      reuseExistingServer: !ci,
    },
  ],
});
