import { accountSchema, apiErrorSchema, type ErrorCode } from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startTestApp, type TestApp } from './support/test-app.js';

const ada = { email: 'ada@example.com', username: 'ada', password: 'correct horse battery' };
const newPassword = 'a different long password';

describe('accounts', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(() => app.reset());
  afterAll(() => app.close());

  const post = (path: string, body: object) => app.http().post(path).send(body);
  const register = (input: object = ada) => post('/accounts', input);
  const signIn = (password = ada.password) => post('/sessions', { email: ada.email, password });

  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    const body = apiErrorSchema.parse(response.body);
    expect(body.code).toBe(code);
    return body;
  }

  /** Waits for the nth email, because email is sent after the response. */
  async function mail(index = 0) {
    return vi.waitFor(() => {
      const message = app.mailer.sent[index];
      if (!message) throw new Error(`Email ${index} was not sent`);
      return message;
    });
  }

  async function linkToken(index = 0): Promise<string> {
    const token = /token=([\w-]+)/.exec((await mail(index)).text)?.[1];
    if (!token) throw new Error('The email has no link');
    return token;
  }

  async function registerVerified() {
    await register().expect(202);
    await post('/accounts/verifications', { token: await linkToken() }).expect(204);
    app.mailer.sent.length = 0;
  }

  function sessionCookie(response: Response): string {
    const header = (response.headers['set-cookie'] as unknown as string[] | undefined)?.[0];
    if (!header) throw new Error('No cookie was set');
    return header;
  }

  const me = (cookie: string) => app.http().get('/accounts/me').set('Cookie', cookie);

  it('signs in without a confirmed email when verification is off', async () => {
    await register().expect(202);
    vi.stubEnv('EMAIL_VERIFICATION', 'off');
    const relaxed = await startTestApp();
    try {
      await relaxed
        .http()
        .post('/sessions')
        .send({ email: ada.email, password: ada.password })
        .expect(201);
    } finally {
      vi.unstubAllEnvs();
      await relaxed.close();
    }
  });

  describe('registration', () => {
    it('goes from registration to a signed-in account', async () => {
      await register({ ...ada, email: ' Ada@Example.com ', username: 'ADA' }).expect(202);
      expectError(await signIn(), 403, 'EMAIL_NOT_VERIFIED');

      const message = await mail();
      expect(message.to).toBe(ada.email);
      await post('/accounts/verifications', { token: await linkToken() }).expect(204);

      const response = await signIn().expect(201);
      const account = accountSchema.strict().parse(response.body);
      expect(account).toMatchObject({ email: ada.email, username: 'ada', displayName: null });
      const cookie = sessionCookie(response);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      await me(cookie).expect(200, response.body as object);
    });

    it('reports invalid fields by name', async () => {
      const response = await register({ email: 'nope', username: 'a b', password: 'short' });
      const { fields } = expectError(response, 400, 'VALIDATION_FAILED');
      expect(Object.keys(fields ?? {}).sort()).toEqual(['email', 'password', 'username']);
    });

    it('answers the same for a registered email, and tells only its owner', async () => {
      const first = await register().expect(202);
      await mail();
      const second = await register({ ...ada, username: 'other' }).expect(202);
      expect(second.body).toEqual(first.body);
      expect((await mail(1)).subject).toContain('already have');
      expect(await app.database.user.count()).toBe(1);
    });

    it('reports a taken username whether or not the email is registered', async () => {
      await register().expect(202);
      expectError(await register({ ...ada, email: 'new@example.com' }), 409, 'USERNAME_TAKEN');
      expectError(await register(), 409, 'USERNAME_TAKEN');
    });

    it('lets only one of several simultaneous registrations take a username', async () => {
      const responses = await Promise.all(
        [1, 2, 3, 4, 5].map((n) => register({ ...ada, email: `user${n}@example.com` })),
      );
      expect(responses.map((r) => r.status).sort()).toEqual([202, 409, 409, 409, 409]);
      expect(await app.database.user.count()).toBe(1);
    });

    it('stores neither the password nor the emailed token', async () => {
      await register().expect(202);
      const token = await linkToken();
      const stored = JSON.stringify(
        await app.database.user.findMany({ include: { verificationTokens: true } }),
      );
      expect(stored).toContain('$argon2id$');
      expect(stored).not.toContain(ada.password);
      expect(stored).not.toContain(token);
    });
  });

  describe('verification links', () => {
    it('work once', async () => {
      await register();
      const token = await linkToken();
      const use = () => post('/accounts/verifications', { token });
      const statuses = (await Promise.all([use(), use(), use()])).map((r) => r.status);
      expect(statuses.sort()).toEqual([204, 400, 400]);
    });

    it('stop working when they expire', async () => {
      await register();
      const token = await linkToken();
      await app.database.verificationToken.updateMany({ data: { expiresAt: new Date(0) } });
      const response = await post('/accounts/verifications', { token });
      expectError(response, 400, 'INVALID_OR_EXPIRED_LINK');
    });

    it('are replaced by a newer link', async () => {
      await register();
      const oldToken = await linkToken();
      await post('/accounts/verification-requests', { email: ada.email }).expect(202);
      const newToken = await linkToken(1);
      const response = await post('/accounts/verifications', { token: oldToken });
      expectError(response, 400, 'INVALID_OR_EXPIRED_LINK');
      await post('/accounts/verifications', { token: newToken }).expect(204);
    });

    it('cannot be used to reset a password', async () => {
      await register();
      const response = await post('/accounts/password-resets', {
        token: await linkToken(),
        password: newPassword,
      });
      expectError(response, 400, 'INVALID_OR_EXPIRED_LINK');
    });
  });

  describe('sign-in', () => {
    beforeEach(registerVerified);

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const wrong = await signIn('not the right password');
      const unknown = await post('/sessions', { ...ada, email: 'nobody@example.com' });
      expectError(wrong, 401, 'INVALID_CREDENTIALS');
      expect(unknown.status).toBe(401);
      expect(unknown.body).toEqual(wrong.body);
    });

    it('is limited after repeated attempts', async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        expect((await signIn('not the right password')).status).toBe(401);
      }
      expectError(await signIn(), 429, 'RATE_LIMITED');
    });

    it('ends at sign-out, even if the cookie was copied', async () => {
      const cookie = sessionCookie(await signIn());
      await app.http().delete('/sessions/current').set('Cookie', cookie).expect(204);
      expectError(await me(cookie), 401, 'UNAUTHENTICATED');
    });

    it('ends when the session expires', async () => {
      const cookie = sessionCookie(await signIn());
      await app.database.session.updateMany({ data: { expiresAt: new Date(0) } });
      expectError(await me(cookie), 401, 'UNAUTHENTICATED');
    });
  });

  describe('password recovery', () => {
    it('changes the password and ends every session', async () => {
      await registerVerified();
      const cookies = [sessionCookie(await signIn()), sessionCookie(await signIn())];
      await post('/accounts/password-reset-requests', { email: ada.email }).expect(202);
      const body = { token: await linkToken(), password: newPassword };
      await post('/accounts/password-resets', body).expect(204);

      for (const cookie of cookies) expectError(await me(cookie), 401, 'UNAUTHENTICATED');
      expectError(await signIn(), 401, 'INVALID_CREDENTIALS');
      await signIn(newPassword).expect(201);
      expectError(await post('/accounts/password-resets', body), 400, 'INVALID_OR_EXPIRED_LINK');
    });

    it('leaves no session for the old password when racing a sign-in', async () => {
      await registerVerified();
      await post('/accounts/password-reset-requests', { email: ada.email });
      const body = { token: await linkToken(), password: newPassword };
      const [reset, ...signIns] = await Promise.all([
        post('/accounts/password-resets', body),
        signIn(),
        signIn(),
        signIn(),
        signIn(),
      ]);
      expect(reset.status).toBe(204);
      for (const response of signIns) {
        if (response.status === 201) {
          expectError(await me(sessionCookie(response)), 401, 'UNAUTHENTICATED');
        }
      }
      expect(await app.database.session.count()).toBe(0);
    });

    it('lets the inbox owner take back an account someone else registered', async () => {
      await register();
      await mail();
      await post('/accounts/password-reset-requests', { email: ada.email }).expect(202);
      await post('/accounts/password-resets', {
        token: await linkToken(1),
        password: newPassword,
      }).expect(204);
      await signIn(newPassword).expect(201);
    });

    it('answers the same for an unknown email, and sends nothing', async () => {
      await post('/accounts/password-reset-requests', { email: 'nobody@example.com' }).expect(202);
      await registerVerified();
      await post('/accounts/password-reset-requests', { email: ada.email }).expect(202);
      expect((await mail()).to).toBe(ada.email);
      expect(app.mailer.sent).toHaveLength(1);
    });
  });

  describe('profile', () => {
    it('requires a session', async () => {
      expectError(await app.http().get('/accounts/me'), 401, 'UNAUTHENTICATED');
      expectError(
        await app.http().patch('/accounts/me').send({ displayName: 'Ada' }),
        401,
        'UNAUTHENTICATED',
      );
    });

    it('sets and clears the display name', async () => {
      await registerVerified();
      const cookie = sessionCookie(await signIn());
      const update = (displayName: string) =>
        app.http().patch('/accounts/me').set('Cookie', cookie).send({ displayName });
      expect((await update(' Ada L ').expect(200)).body).toMatchObject({ displayName: 'Ada L' });
      expect((await update('').expect(200)).body).toMatchObject({ displayName: null });
    });
  });

  it('rejects writes from another website', async () => {
    const response = await signIn().set('Origin', 'https://evil.example');
    expectError(response, 403, 'UNTRUSTED_ORIGIN');
  });

  it('refuses emails that are not lower case, whatever code writes them', async () => {
    const data = { email: 'Ada@example.com', username: 'ada', passwordHash: 'x' };
    await expect(app.database.user.create({ data })).rejects.toThrow();
  });
});
