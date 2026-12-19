import { expect, type Page } from '@playwright/test';
import { openSession, password, showNames, test } from './support';

const chat = (page: Page) => page.getByRole('region', { name: 'Chat' });
const send = async (page: Page, text: string) => {
  await chat(page).getByRole('textbox', { name: 'Message' }).fill(text);
  await chat(page).getByRole('button', { name: 'Send' }).click();
};
const messages = (page: Page) => chat(page).getByRole('listitem');

test('members chat in a room and catch up after losing their connection', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const pages = [];
  for (const displayName of ['Ada', 'Tunde']) {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    pages.push(page);
  }
  const [ada, tunde] = pages as [Page, Page];
  const created = await ada.request.post('/api/rooms', { data: { name: 'Finals' } });
  const room = (await created.json()) as { id: string; invite: { token: string } };
  await tunde.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  await showNames([ada, tunde], room.id);
  for (const page of [ada, tunde]) await page.goto(`/rooms/${room.id}`);

  await send(ada, 'Rock beats you');
  await expect(messages(tunde)).toHaveText(/Ada.*Rock beats you/);
  await expect(chat(ada).getByRole('textbox')).toHaveValue('');

  // One long word must not stretch everyone's page.
  await send(ada, 'a'.repeat(400));
  await expect(messages(tunde)).toHaveCount(2);
  // Not innerWidth, which grows with the page on phones.
  expect(await tunde.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    tunde.viewportSize()!.width,
  );
  await chat(ada).getByRole('button', { name: 'Delete your message: aaa' }).click();
  await expect(messages(tunde)).toHaveCount(1);

  // A failed message stays in the box, and sending it again posts it once.
  await tunde.context().setOffline(true);
  await send(tunde, 'Not this time');
  await expect(chat(tunde)).toContainText('We could not reach Betaway');
  await send(ada, 'Are you there?');
  await tunde.context().setOffline(false);
  await chat(tunde).getByRole('button', { name: 'Send' }).click();
  await expect(messages(tunde)).toHaveCount(3, { timeout: 15_000 });
  await expect(messages(ada)).toHaveText([/Rock beats you/, /Are you there/, /Not this time/]);

  // Tunde can delete only their own message, and Ada, the host, any.
  await expect(chat(tunde).getByRole('button', { name: /^Delete/ })).toHaveCount(1);
  await chat(ada).getByRole('button', { name: "Delete Tunde's message: Not this time" }).click();
  await expect(messages(tunde)).toHaveCount(2);
  await tunde.reload();
  await expect(messages(tunde)).toHaveCount(2);
});
