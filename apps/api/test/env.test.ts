import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const valid = {
  API_PORT: '4100',
  DATABASE_URL: 'postgresql://user:secret@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Betaway <no-reply@example.com>',
  WEB_ORIGIN: 'http://localhost:3100',
  LIVEKIT_URL: 'ws://localhost:7880',
  LIVEKIT_API_KEY: 'key',
  LIVEKIT_API_SECRET: 'a secret of at least 32 characters',
};

describe('parseEnv', () => {
  it('parses valid configuration', () => {
    expect(parseEnv(valid)).toEqual({
      ...valid,
      API_PORT: 4100,
      TRUSTED_PROXIES: 'loopback',
      EMAIL_VERIFICATION: 'required',
      CRYPTO_PROVIDER: 'simulated',
    });
  });

  it('needs all three Breet keys when Breet is the crypto provider', () => {
    const keys = { BREET_APP_ID: 'id', BREET_APP_SECRET: 'secret', BREET_WEBHOOK_SECRET: 'hook' };
    expect(parseEnv({ ...valid, CRYPTO_PROVIDER: 'breet', ...keys }).CRYPTO_PROVIDER).toBe('breet');
    expect(() =>
      parseEnv({ ...valid, CRYPTO_PROVIDER: 'breet', ...keys, BREET_WEBHOOK_SECRET: '' }),
    ).toThrow('Missing or invalid environment variables: CRYPTO_PROVIDER');
    expect(() => parseEnv({ ...valid, CRYPTO_PROVIDER: 'coinbase' })).toThrow('CRYPTO_PROVIDER');
  });

  it('names every bad variable', () => {
    expect(() => parseEnv({ ...valid, API_PORT: 'abc', REDIS_URL: undefined })).toThrow(
      'Missing or invalid environment variables: API_PORT, REDIS_URL',
    );
  });

  it('rejects a web origin with a path, which would never match a browser origin', () => {
    expect(() => parseEnv({ ...valid, WEB_ORIGIN: 'http://localhost:3100/' })).toThrow(
      'WEB_ORIGIN',
    );
  });

  it('allows email verification to be off on localhost only', () => {
    const off = { ...valid, EMAIL_VERIFICATION: 'off' };
    expect(parseEnv(off).EMAIL_VERIFICATION).toBe('off');
    for (const WEB_ORIGIN of ['https://betaway.example', 'http://localhost.example']) {
      expect(() => parseEnv({ ...off, WEB_ORIGIN })).toThrow('EMAIL_VERIFICATION');
    }
  });

  it('takes a Paystack test key, and refuses a live one so that no real money moves', () => {
    for (const key of ['sk_test_abc123', 'rk_test_Ab-c_1']) {
      expect(parseEnv({ ...valid, PAYSTACK_SECRET_KEY: key }).PAYSTACK_SECRET_KEY).toBe(key);
    }
    expect(parseEnv({ ...valid, PAYSTACK_SECRET_KEY: '' }).PAYSTACK_SECRET_KEY).toBeUndefined();
    for (const key of ['sk_live_abc123', 'rk_live_abc123', 'pk_test_abc123']) {
      expect(() => parseEnv({ ...valid, PAYSTACK_SECRET_KEY: key })).toThrow(
        'Missing or invalid environment variables: PAYSTACK_SECRET_KEY',
      );
    }
  });

  it('does not leak the value of a bad variable', () => {
    const parse = () => parseEnv({ ...valid, DATABASE_URL: 'mysql://user:hunter2@host/db' });
    expect(parse).toThrow('DATABASE_URL');
    expect(parse).not.toThrow('hunter2');
  });
});
