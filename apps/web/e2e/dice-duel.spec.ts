import { expect, type Page } from '@playwright/test';
import { openSession, password, showNames, test } from './support';

test.describe.configure({ timeout: 120_000 });

const panel = (page: Page) => page.getByRole('region', { name: 'Match', exact: true });

test('two players finish a staked dice duel', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const pages: Page[] = [];
  for (const displayName of ['Ada', 'Tunde']) {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    pages.push(page);
  }
  const [ada, tunde] = pages as [Page, Page];
  const created = await ada.request.post('/api/rooms', { data: { name: 'Dice night' } });
  const room = (await created.json()) as { id: string; invite: { token: string } };
  await tunde.request.post('/api/rooms/joins', { data: { token: room.invite.token } });
  await showNames(pages, room.id);
  for (const page of pages) await page.goto(`/rooms/${room.id}`);

  await panel(ada).getByText('Dice duel').click();
  await expect(panel(ada)).toContainText('Everyone rolls two dice.');
  await panel(ada).getByRole('button', { name: 'Challenge 1 player for ₦500' }).click();
  await expect(panel(tunde).getByRole('heading', { name: 'Dice duel' })).toBeVisible();
  await panel(tunde).getByRole('button', { name: 'Accept and stake ₦500' }).click();
  await panel(ada).getByRole('button', { name: 'Start with 2 players' }).click();

  const roll = (page: Page) => panel(page).getByRole('button', { name: 'Roll', exact: true });
  await roll(ada).click();
  await expect(panel(ada)).toContainText('You rolled.');
  await expect(panel(ada).getByRole('region', { name: 'Round 1 result' })).toHaveCount(0);
  await expect(panel(tunde).getByRole('listitem').filter({ hasText: 'Ada' })).toContainText(
    'Has rolled',
  );
  await roll(tunde).click();
  await expect(panel(ada).getByRole('region', { name: 'Round 1 result' })).toContainText(
    /\d \+ \d = \d+, \+[01]/,
  );

  // The dice are real, so a tie for first can add rounds.
  const winner = panel(ada).getByRole('heading', { name: /wins?\.$/ });
  await expect(async () => {
    for (const page of pages) {
      if (await roll(page).isVisible()) await roll(page).click({ timeout: 1_000 });
    }
    await expect(winner).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 90_000 });
  await expect(ada.getByRole('list', { name: 'Past matches' })).toContainText('Dice duel: ');
  await expect(panel(ada).getByRole('list', { name: 'Scores' })).toContainText('Wins ₦1,000');
  const width = ada.viewportSize()!.width;
  expect(await ada.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
