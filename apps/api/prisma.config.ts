import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Generating the client needs no database, so an unset URL is allowed here.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
