import { randomBytes, randomInt } from 'node:crypto';
import {
  expect,
  test as base,
  type APIRequestContext,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test';

const mailpit = `http://localhost:${process.env.MAILPIT_WEB_PORT}`;
export const password = 'correct horse battery';

// Each test gets its own address, so that repeated runs do not reach the IP rate limits.
export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires this form.
  extraHTTPHeaders: async ({}, use) => {
    const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
    await use({ 'X-Forwarded-For': ip });
  },
});

export function newUser() {
  const username = `e2e_${randomBytes(6).toString('hex')}`;
  return { username, email: `${username}@example.com` };
}

/** Reads the link from the newest email with this subject in the development inbox. */
export async function emailedLink(request: APIRequestContext, to: string, subject: string) {
  const query = new URLSearchParams({ query: `to:"${to}" subject:"${subject}"` });
  let link = '';
  await expect(async () => {
    const search = await request.get(`${mailpit}/api/v1/search?${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    expect(messages.length).toBeGreaterThan(0);
    const message = await request.get(`${mailpit}/api/v1/message/${messages[0]?.ID}`);
    const { Text } = (await message.json()) as { Text: string };
    link = /https?:\/\/\S+token=\S+/.exec(Text)?.[0] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 10_000 });
  return link;
}

/** Creates a confirmed account through the API. accounts.spec.ts covers the screens. */
export async function createAccount(request: APIRequestContext) {
  const user = newUser();
  const send = async (path: string, data: object) =>
    expect(await request.post(`/api${path}`, { data })).toBeOK();
  await send('/accounts', { ...user, password });
  const link = await emailedLink(request, user.email, 'Confirm your email');
  await send('/accounts/verifications', { token: new URL(link).searchParams.get('token') });
  return user;
}

export async function signIn(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** A separate browser session, because each user needs their own cookies. */
export async function openSession(browser: Browser, options: BrowserContextOptions) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  return { page, user: await createAccount(page.request) };
}

/** The match in a room page. "Past matches" is a separate region. */
export const matchPanel = (page: Page) => page.getByRole('region', { name: 'Match', exact: true });

/** What other players see instead of this page's user's name. */
export async function aliasOf(page: Page): Promise<string> {
  const response = await page.request.get('/api/accounts/me');
  return ((await response.json()) as { alias: string }).alias;
}

/**
 * Members appear by their alias unless they show their name in the room. These friends do, so
 * the tests can tell them apart by name.
 */
export async function showNames(pages: Page[], roomId: string) {
  for (const page of pages) {
    const shown = await page.request.patch(`/api/rooms/${roomId}/members/me`, {
      data: { showName: true },
    });
    expect(shown.ok()).toBe(true);
  }
}

/** Opens a room with a named user in each page. The first one is the host. */
export async function openRoom(
  browser: Browser,
  options: BrowserContextOptions,
  displayNames: string[],
): Promise<Page[]> {
  const pages: Page[] = [];
  for (const displayName of displayNames) {
    const { page, user } = await openSession(browser, options);
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    pages.push(page);
  }
  const [host, ...guests] = pages as [Page, ...Page[]];
  const created = await host.request.post('/api/rooms', { data: { name: 'Game night' } });
  const room = (await created.json()) as { id: string; invite: { token: string } };
  for (const guest of guests) {
    await guest.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  }
  await showNames(pages, room.id);
  for (const page of pages) await page.goto(`/rooms/${room.id}`);
  return pages;
}
