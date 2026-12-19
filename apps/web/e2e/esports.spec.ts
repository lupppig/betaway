import { expect, type Page } from '@playwright/test';
import { esportsEventsSchema } from '@betaway/contracts';
import { openSession, password, test } from './support';

test.describe.configure({ timeout: 60_000 });

/** Simulated traders leave matches that start late alone, so only these two players set its odds. */
const market = (page: Page, team: string) =>
  page.getByRole('region', { name: `${team} to win`, exact: true });
const slip = (page: Page) => page.getByRole('complementary', { name: 'Bet slip' });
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

  await ada.goto('/');
  await expect(
    ada.getByText('Matches marked simulated are invented.', { exact: false }),
  ).toBeVisible();
  // One of the last to start, so that it stays pre-match for the whole test. The market is
  // shared with everyone, so tests that run together must not use the same one.
  const lists = esportsEventsSchema.parse(
    await (await ada.request.get('/api/esports/events')).json(),
  );
  // Esports made before it was switched off can still be in the list for a while.
  const football = lists.upcoming.filter(({ game }) => game === 'FOOTBALL');
  const event = football.at(-1 - (test.info().workerIndex % 4))!;
  expect(event, 'Needs upcoming football. Run the API without SPORTMONKS_API_TOKEN.').toBeDefined();
  await ada.locator(`a[href="/live/${event.id}"]`).click();
  await expect(ada).toHaveURL(`/live/${event.id}`);
  await tunde.goto(`/live/${event.id}`);

  // Nobody has offered anything, so Ada sets the odds.
  await market(ada, event.home)
    .getByRole('button', { name: /^Yes, / })
    .click();
  await slip(ada).getByLabel('Your odds').fill('60');
  await slip(ada).getByLabel('Stake').fill('400');
  await slip(ada).getByRole('button', { name: 'Offer ₦400 at 2.50' }).click();
  await slip(ada).getByRole('button', { name: 'Done' }).click();
  await expect(bets(ada)).toContainText('₦400 in escrow, on offer at 2.50');

  // Tunde sees the other side of it without loading the page again, and takes half.
  await market(tunde, event.home)
    .getByRole('button', { name: `No, ${event.home} to win, odds 1.67` })
    .click();
  await slip(tunde).getByLabel('Stake').fill('300');
  await slip(tunde).getByRole('button', { name: 'Bet ₦300 at 1.67' }).click();
  await expect(bets(tunde)).toContainText('₦300 at 1.67, pays ₦500');

  await expect(bets(ada)).toContainText('₦200 at 2.50, pays ₦500');
  await ada.getByRole('button', { name: 'Cancel offer' }).click();
  await expect(ada.getByRole('button', { name: 'Cancel offer' })).toHaveCount(0);
  await expect(market(ada, event.home)).toContainText(/₦[\d,]+ matched/);

  await ada.goto('/wallet');
  await expect(ada.getByText('₦9,800', { exact: true })).toBeVisible();
  await ada.goto('/bets');
  await expect(bets(ada)).toContainText(`${event.home} against ${event.away}`);

  const width = ada.viewportSize()!.width;
  for (const page of [ada, tunde]) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
});

test('a player offers odds on the draw in a football match, and others see every market', async ({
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
  await ada.goto('/?game=FOOTBALL');
  await expect(ada.getByRole('heading', { name: 'Football, live now' })).toBeVisible();
  // The last ones have not started when the test ends.
  const lists = esportsEventsSchema.parse(
    await (await ada.request.get('/api/esports/events')).json(),
  );
  const football = lists.upcoming.filter(({ game }) => game === 'FOOTBALL');
  const event = football.at(-1 - (test.info().workerIndex % 4))!;
  expect(event, 'Needs upcoming football. Run the API without SPORTMONKS_API_TOKEN.').toBeDefined();
  const row = ada.getByRole('listitem').filter({ has: ada.locator(`a[href="/live/${event.id}"]`) });
  for (const result of [`Home, ${event.home} to win`, 'Draw', `Away, ${event.away} to win`]) {
    await expect(row.getByRole('button', { name: new RegExp(`^${result}, `) })).toBeVisible();
  }

  // Higher odds than anyone accepts, so it stays an offer.
  await row.getByRole('button', { name: /^Draw, / }).click();
  await slip(ada)
    .getByText('Set your odds')
    .or(slip(ada).getByText('Your odds', { exact: true }))
    .first()
    .click();
  await slip(ada).getByLabel('Your odds', { exact: true }).fill('90');
  await slip(ada).getByLabel('Stake').fill('100');
  await slip(ada).getByRole('button', { name: 'Offer ₦100 at 10.00' }).click();
  await slip(ada).getByRole('button', { name: 'Done' }).click();

  await tunde.goto(`/live/${event.id}`);
  await expect(tunde.getByRole('region', { name: 'Total goals' })).toContainText('Over 2.5');
  const draw = tunde.getByRole('region', { name: 'Draw', exact: true });
  await draw.getByRole('button', { name: /^No, Draw, / }).click();
  await expect(slip(tunde)).toContainText('No draw');
  await expect(slip(tunde)).toContainText(`${event.home} v ${event.away}`);

  await ada.goto('/bets');
  await expect(bets(ada)).toContainText('Draw');
  await expect(bets(ada)).toContainText('₦100 in escrow, on offer at 10.00');
});
