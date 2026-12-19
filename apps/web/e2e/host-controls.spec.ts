import { expect, type Page } from '@playwright/test';
import { aliasOf, openSession, password, showNames, test } from './support';

const panel = (page: Page) => page.getByRole('region', { name: 'Match', exact: true });

test('a host removes a member, but never one who has accepted the match', async ({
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
  const invite = `/join?token=${room.invite.token}`;
  await tunde.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  await showNames([ada, tunde], room.id);
  for (const page of [ada, tunde]) await page.goto(`/rooms/${room.id}`);
  await expect(tunde.getByRole('button', { name: /^Remove/ })).toHaveCount(0);

  // Once Tunde accepts, Ada can neither remove them nor close the room.
  await panel(ada).getByRole('button', { name: 'Challenge 1 player' }).click();
  await panel(tunde).getByRole('button', { name: 'Accept' }).click();
  await expect(ada.getByText('Locked in until the match ends')).toBeVisible();
  await expect(ada.getByRole('button', { name: 'Remove Tunde' })).toHaveCount(0);
  await ada.getByRole('button', { name: 'Close room' }).click();
  await ada.getByRole('button', { name: 'Close room' }).click();
  await expect(ada.getByText('You can close the room once it ends.')).toBeVisible();

  // Once the match is over, Ada can remove them, and an invite no longer works for them.
  await panel(ada).getByRole('button', { name: 'Cancel match' }).click();
  await ada.getByRole('button', { name: 'Remove Tunde' }).click();
  await ada.getByRole('button', { name: 'Remove Tunde' }).click();
  await expect(tunde.getByRole('heading', { name: 'You cannot open this room' })).toBeVisible();
  await tunde.goto(invite);
  await tunde.getByRole('button', { name: 'Join room' }).click();
  await expect(tunde.getByText('The host removed you from this room.')).toBeVisible();

  // Someone removed is no longer in the room, so they appear by their alias.
  await ada.getByRole('button', { name: `Let ${await aliasOf(tunde)} back in` }).click();
  await expect(ada.getByRole('heading', { name: 'Removed' })).toHaveCount(0);
  await tunde.getByRole('button', { name: 'Join room' }).click();
  await expect(tunde.getByRole('heading', { name: 'Finals' })).toBeVisible();
});
