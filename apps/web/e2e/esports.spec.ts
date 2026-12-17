import { expect, type Page } from '@playwright/test';
import { esportsEventsSchema } from '@betaway/contracts';
import { openSession, password, test } from './support';

test.describe.configure({ timeout: 60_000 });

const market = (page: Page) => page.getByRole('region', { name: 'Match winner', exact: true });
const bets = (page: Page) => page.getByRole('list', { name: 'Your bets' });

test('two players set, take and cancel odds on a simulated match', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const open = async () => {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    return page;
  };
  const [ada, tunde] = [await open(), await open()];

  await ada.goto('/live');
  await expect(ada.getByText('Simulated matches.')).toBeVisible();
  // One of the last to start, so that it stays pre-match for the whole test. The market is
  // shared with everyone, so tests that run together must not use the same one.
  const lists = esportsEventsSchema.parse(
    await (await ada.request.get('/api/esports/events')).json(),
  );
  const event = lists.upcoming.at(-1 - (test.info().workerIndex % 5))!;
  await ada.locator(`a[href="/live/${event.id}"]`).click();
  await expect(ada).toHaveURL(`/live/${event.id}`);
  await tunde.goto(`/live/${event.id}`);

  // Nobody has offered anything, so Ada sets the odds.
  await market(ada).getByRole('button', { name: event.home }).click();
  await market(ada).getByLabel('Your odds').fill('60');
  await market(ada).getByLabel('Stake, in naira').fill('400');
  await market(ada).getByRole('button', { name: 'Offer ₦400 at 2.50' }).click();
  await expect(bets(ada)).toContainText('₦400 still on offer at 2.50');

  // Tunde sees the other side of it without loading the page again, and takes half.
  await market(tunde)
    .getByRole('button', { name: `${event.away} 1.67` })
    .click();
  await market(tunde).getByLabel('Stake, in naira').fill('300');
  await market(tunde).getByRole('button', { name: 'Bet ₦300 at 1.67' }).click();
  await expect(bets(tunde)).toContainText('₦300 at 1.67, pays ₦500');

  await expect(bets(ada)).toContainText('₦200 at 2.50, pays ₦500');
  await ada.getByRole('button', { name: 'Cancel offer' }).click();
  await expect(ada.getByRole('button', { name: 'Cancel offer' })).toHaveCount(0);
  await expect(market(ada)).toContainText(/₦[\d,]+ matched/);

  await ada.goto('/wallet');
  await expect(ada.getByText('₦9,800', { exact: true })).toBeVisible();
  await ada.goto('/live');
  await expect(bets(ada)).toContainText(`${event.home} against ${event.away}`);

  const width = ada.viewportSize()!.width;
  for (const page of [ada, tunde]) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
});
