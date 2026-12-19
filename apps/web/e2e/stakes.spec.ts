import { expect, type Page } from '@playwright/test';
import { openSession, password, showNames, test } from './support';

test.describe.configure({ timeout: 90_000 });

const panel = (page: Page) => page.getByRole('region', { name: 'Match', exact: true });
const balance = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Wallet:/ });

test('players stake test money, and a custom split pays first and second', async ({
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
  for (const page of [tunde, chidi]) {
    await page.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  }
  await showNames(players, room.id);
  for (const page of players) await page.goto(`/rooms/${room.id}`);
  await expect(balance(ada)).toContainText('₦10,000');

  // Stakes are whole naira.
  await panel(ada).getByLabel('Stake each').fill('1000.5');
  await expect(panel(ada).getByText('Stake a whole amount between')).toBeVisible();
  // Percentages that leave money without an owner cannot be offered.
  await panel(ada).getByLabel('Stake each').fill('1000');
  await panel(ada).getByText('Top two').click();
  await panel(ada).getByText('Custom').click();
  await panel(ada).getByLabel('1st place').fill('40');
  await expect(panel(ada).getByText('The prizes must add up to 100%.')).toBeVisible();
  await expect(panel(ada).getByRole('button', { name: /^Challenge/ })).toHaveCount(0);
  await panel(ada).getByLabel('1st place').fill('80');
  await panel(ada).getByLabel('2nd place').fill('20');
  // Clearing the stake and typing it again keeps the split, and still shows it.
  await panel(ada).getByLabel('Stake each').fill('');
  await panel(ada).getByLabel('Stake each').fill('1000');
  await expect(panel(ada).getByLabel('1st place')).toHaveValue('80');
  await panel(ada).getByRole('button', { name: 'Challenge 2 players for ₦1,000' }).click();
  await expect(balance(ada)).toContainText('₦9,000');

  // Opponents see the terms before they commit.
  await expect(panel(tunde)).toContainText('Pot if all 3 play₦3,000');
  await expect(panel(tunde)).toContainText('1st place, 80%₦2,400');
  await expect(panel(tunde)).toContainText('Test money. It has no value');
  for (const page of [tunde, chidi]) {
    await panel(page).getByRole('button', { name: 'Accept and stake ₦1,000' }).click();
    await expect(balance(page)).toContainText('₦9,000');
  }
  await panel(ada).getByRole('button', { name: 'Start with 3 players' }).click();
  await expect(panel(tunde)).toContainText('₦3,000 in escrow');
  await expect(panel(tunde)).toContainText('Shared 80/20');

  // Ada and Tunde both beat Chidi in the last round, so Tunde takes second.
  for (const [round, adas, tundes, chidis] of [
    [1, 'Rock', 'Scissors', 'Scissors'],
    [2, 'Rock', 'Scissors', 'Scissors'],
    [3, 'Scissors', 'Scissors', 'Paper'],
  ] as const) {
    for (const page of players) {
      await expect(panel(page).getByRole('heading', { name: `Round ${round} of 3` })).toBeVisible();
    }
    for (const [page, choice] of [
      [ada, adas],
      [tunde, tundes],
      [chidi, chidis],
    ] as const) {
      await panel(page).getByRole('button', { name: choice }).click();
    }
  }
  await expect(panel(ada).getByRole('heading', { name: 'You win.' })).toBeVisible();
  const scores = panel(tunde).getByRole('list', { name: 'Scores' }).getByRole('listitem');
  await expect(scores.filter({ hasText: 'Ada' })).toContainText('Wins ₦2,400');
  await expect(scores.filter({ hasText: 'Tunde' })).toContainText('Wins ₦600');
  await expect(scores.filter({ hasText: 'Chidi' })).toContainText('Wins nothing');
  await expect(balance(ada)).toContainText('₦11,400');
  await expect(balance(tunde)).toContainText('₦9,600');

  await balance(ada).click();
  await expect(ada.getByRole('heading', { name: 'Wallet', exact: true })).toBeVisible();
  await expect(ada.getByRole('list', { name: 'Transactions' }).getByRole('listitem')).toContainText(
    ['+₦2,400', '−₦1,000', '+₦10,000'],
  );
  const width = ada.viewportSize()!.width;
  expect(await ada.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

  // A stake returned while Ada is elsewhere reaches the header at the next page.
  const opened = await ada.request.post(`/api/rooms/${room.id}/matches`, {
    data: { totalRounds: 3, stake: 50_000, playerIds: await memberIds(tunde) },
  });
  const { match } = (await opened.json()) as { match: { id: string } };
  await ada.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Games' }).click();
  await expect(balance(ada)).toContainText('₦10,900');
  await ada.request.delete(`/api/matches/${match.id}`);
  await balance(ada).click();
  await expect(balance(ada)).toContainText('₦11,400');
});

async function memberIds(page: Page): Promise<string[]> {
  const response = await page.request.get('/api/accounts/me');
  return [((await response.json()) as { id: string }).id];
}
