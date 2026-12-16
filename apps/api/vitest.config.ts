import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: 'test/support/global-setup.ts',
    setupFiles: 'test/support/use-test-environment.ts',
    // Integration tests share one database and one Redis.
    fileParallelism: false,
  },
});
