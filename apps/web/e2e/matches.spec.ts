import { expect, type Page } from '@playwright/test';
import { aliasOf, openSession, password, showNames, test } from './support';

test.describe.configure({ timeout: 90_000 });

const panel = (page: Page) => page.getByRole('region', { name: 'Match', exact: true });
const pick = (page: Page, choice: string) =>
  panel(page).getByRole('button', { name: choice }).click();

test('three players finish a match of rock-paper-scissors and see it in their records', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const players = [];
  for (const displayName of ['Ada', 'Tunde', 'Chidi']) {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    players.push(page);
  }
  const [ada, tunde, chidi] = players as [Page, Page, Page];
  const created = await ada.request.post('/api/rooms', { data: { name: 'Finals' } });
  const room = (await created.json()) as { id: string; invite: { token: string } };

  await showNames([ada], room.id);
  await ada.goto(`/rooms/${room.id}`);
  await expect(panel(ada)).toContainText('You need an opponent');
  for (const page of [tunde, chidi]) {
    await page.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
    await showNames([page], room.id);
    await page.goto(`/rooms/${room.id}`);
  }

  // Ada's page learns about the new members, and theirs about the challenge, without a reload.
  await panel(ada).getByRole('button', { name: 'Challenge 2 players' }).click();
  await panel(tunde).getByRole('button', { name: 'Accept' }).click();
  await panel(chidi).getByRole('button', { name: 'Accept' }).click();
  await panel(ada).getByRole('button', { name: 'Start with 3 players' }).click();

  await expect(panel(tunde).getByRole('heading', { name: 'Round 1 of 3' })).toBeVisible();
  await pick(ada, 'Rock');
  await expect(panel(ada)).toContainText('You chose rock.');
  await expect(panel(tunde).getByRole('listitem').filter({ hasText: 'Ada' })).toContainText(
    'Has chosen',
  );
  await ada.reload();
  await expect(panel(ada)).toContainText('You chose rock.');

  await pick(tunde, 'Scissors');
  await pick(chidi, 'Scissors');
  await expect(panel(chidi).getByRole('region', { name: 'Round 1 result' })).toContainText(
    'Rock, +2',
  );

  for (const round of [2, 3]) {
    for (const page of players) {
      await expect(panel(page).getByRole('heading', { name: `Round ${round} of 3` })).toBeVisible();
    }
    await pick(tunde, 'Scissors');
    await pick(ada, 'Rock');
    await pick(chidi, 'Scissors');
  }
  await expect(panel(ada).getByRole('heading', { name: 'You win.' })).toBeVisible();
  await expect(panel(tunde).getByRole('heading', { name: 'Ada wins.' })).toBeVisible();
  await expect(panel(tunde).getByRole('list', { name: 'Scores' })).toContainText('6 points');
  await expect(panel(chidi).getByRole('button', { name: 'Challenge 2 players' })).toBeVisible();

  // The result joins the room's past matches without a reload, and each player's record.
  await expect(chidi.getByRole('list', { name: 'Past matches' })).toContainText('Ada won');
  await tunde.goto('/record');
  await expect(tunde.getByRole('heading', { name: 'Your record' })).toBeVisible();
  await expect(tunde.getByRole('definition').nth(1)).toHaveText('1');
  // A record spans many rooms, so it names opponents by their alias.
  await expect(
    tunde.getByRole('region', { name: 'Head-to-head' }).getByRole('listitem'),
  ).toContainText([await aliasOf(ada), await aliasOf(chidi)]);
  await expect(tunde.getByRole('region', { name: 'Head-to-head' })).toContainText('they lead');
});
