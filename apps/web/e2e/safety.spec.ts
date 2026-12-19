import { expect, type Page } from '@playwright/test';
import { aliasOf, openSession, password, test } from './support';

const chat = (page: Page) => page.getByRole('region', { name: 'Chat' });
const send = async (page: Page, text: string) => {
  await chat(page).getByRole('textbox', { name: 'Message' }).fill(text);
  await chat(page).getByRole('button', { name: 'Send' }).click();
};

test('a player reports and blocks a stranger, and unblocks them later', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const pages: Page[] = [];
  for (let index = 0; index < 2; index++) {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    pages.push(page);
  }
  const [ada, tunde] = pages as [Page, Page];
  const created = await ada.request.post('/api/rooms', { data: { name: 'Finals' } });
  const room = (await created.json()) as { id: string; invite: { token: string } };
  await tunde.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  for (const page of pages) await page.goto(`/rooms/${room.id}`);
  const adaAlias = await aliasOf(ada);

  await send(ada, 'You will lose everything');
  await expect(chat(tunde)).toContainText('You will lose everything');

  const members = tunde.getByRole('list', { name: 'Members' });
  await members.getByRole('button', { name: `Report ${adaAlias}` }).click();
  await members.getByLabel('Abuse or threats').check();
  await members.getByLabel('What happened (optional)').fill('Threats in chat');
  await members.getByRole('button', { name: 'Send report' }).click();
  await expect(members).toContainText('Report sent.');

  await members.getByRole('button', { name: `Block ${adaAlias}` }).click();
  await members.getByRole('button', { name: `Block ${adaAlias}`, exact: true }).click();
  await expect(members).toContainText(`${adaAlias} (blocked)`);
  // What Ada wrote, and writes next, is hidden from Tunde only.
  await expect(chat(tunde)).not.toContainText('You will lose everything');
  await send(ada, 'Still there?');
  await expect(chat(ada)).toContainText('Still there?');
  await expect(chat(tunde)).not.toContainText('Still there?');

  await tunde.goto('/account');
  const blocked = tunde.getByRole('list', { name: 'Blocked players' });
  await expect(blocked).toContainText(adaAlias);
  await blocked.getByRole('button', { name: `Unblock ${adaAlias}` }).click();
  await expect(tunde.getByText('You have not blocked anyone.')).toBeVisible();
});
