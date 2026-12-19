import { existsSync } from 'node:fs';
import { z } from 'zod';

const fields = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  MAIL_FROM: z.string().min(1),
  /** Public origin of the web app. Used in emailed links and to reject cross-site requests. */
  WEB_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .refine((value) => URL.canParse(value) && new URL(value).origin === value),
  /** `off` lets people sign in without confirming their email. For local development only. */
  EMAIL_VERIFICATION: z.enum(['required', 'off']).default('required'),
  /** `on` offers odds with test money on simulated events. For local development only. */
  SIMULATED_TRADERS: z.enum(['on', 'off']).default('off'),
  /**
   * Real football from Sportmonks. Without it, the football is simulated. Its terms decide
   * whether it may be used for betting with real money.
   */
  SPORTMONKS_API_TOKEN: z
    .string()
    .optional()
    .transform((value) => value || undefined),
  /** Where browsers and this API reach LiveKit. */
  LIVEKIT_URL: z.url({ protocol: /^wss?$/ }),
  LIVEKIT_API_KEY: z.string().min(1),
  LIVEKIT_API_SECRET: z.string().min(32),
  /**
   * A Paystack test secret key. Deposits then go through Paystack's checkout; without one they
   * are simulated. A live key is refused: balances are test money, so no real money may move.
   */
  PAYSTACK_SECRET_KEY: z
    .string()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || /^[sr]k_test_[\w-]+$/.test(value)),
  /** Proxies whose X-Forwarded-For header is believed, in Express `trust proxy` format. */
  TRUSTED_PROXIES: z.string().min(1).default('loopback'),
});

const isLocal = (env: z.infer<typeof fields>) => new URL(env.WEB_ORIGIN).hostname === 'localhost';
const envSchema = fields
  .refine((env) => env.EMAIL_VERIFICATION === 'required' || isLocal(env), {
    path: ['EMAIL_VERIFICATION'],
  })
  .refine((env) => env.SIMULATED_TRADERS === 'off' || isLocal(env), {
    path: ['SIMULATED_TRADERS'],
  });

export type Env = z.infer<typeof envSchema>;

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

/** Throws, naming the variables but never their values, when configuration is invalid. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
  throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
}

/** Loads the repository's .env when present. Variables already set take precedence. */
export function loadEnv(): Env {
  const envFile = new URL('../../../../.env', import.meta.url);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  return parseEnv(process.env);
}
