import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// Next only reads .env files beside the app; this repository keeps one at the root.
const root = resolve(process.cwd(), '../..');
const envFile = resolve(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config: NextConfig = { turbopack: { root } };

export default config;
