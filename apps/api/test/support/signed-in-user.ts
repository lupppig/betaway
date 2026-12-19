import { createSecretToken } from '../../src/modules/accounts/domain/secret-token.js';
import type { TestApp } from './test-app.js';

/** Creates the user directly, because accounts.test.ts covers registration. */
export async function createSignedInUser(app: TestApp, username: string) {
  const { token, tokenHash } = createSecretToken();
  const user = await app.database.user.create({
    data: {
      username,
      email: `${username}@example.com`,
      passwordHash: 'unused',
      emailVerifiedAt: new Date(),
      sessions: { create: { tokenHash, expiresAt: new Date(Date.now() + 60_000) } },
    },
  });
  const cookie = `betaway_session=${token}`;
  const send = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object) =>
    app.http()[method](path).set('Cookie', cookie).send(body);
  return {
    id: user.id,
    /** What other players see. */
    alias: user.alias,
    cookie,
    get: (path: string) => send('get', path),
    post: (path: string, body?: object) => send('post', path, body),
    patch: (path: string, body?: object) => send('patch', path, body),
    delete: (path: string) => send('delete', path),
  };
}

export type SignedInUser = Awaited<ReturnType<typeof createSignedInUser>>;
