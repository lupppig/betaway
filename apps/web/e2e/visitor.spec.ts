import { expect, type Page } from '@playwright/test';
import { openSession, password, test } from './support';

test('a visitor can see the odds, and is asked to sign in to bet', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Bet against people, not the house',
  );
  // The last one is far from starting, so its market stays open.
  const upcoming = page
    .getByRole('listitem')
    .filter({ has: page.getByText('5 markets') })
    .last();
  await upcoming.getByRole('button').first().click();
  const slip = page.getByRole('complementary', { name: 'Bet slip' });
  await expect(slip).toBeFocused();
  await expect(slip).toContainText(' to win');
  await slip.getByRole('link', { name: 'Sign in to bet' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Flive%2F/);
});

test('a visitor can see open challenges, and pages of an account need one', async ({ page }) => {
  await page.goto('/games?game=LUDO');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ludo for stakes');
  await expect(page.getByRole('radio', { name: 'Ludo' })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Open challenges' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to play' })).toBeVisible();

  for (const path of ['/bets', '/rooms', '/wallet', '/analysis', '/record', '/account']) {
    await page.goto(path);
    await expect(page).toHaveURL('/sign-in');
  }
});

test('nothing animates for people who ask for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
  );
  expect(running).toBe(0);
});

const widerThanScreen = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('no public page scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/games', '/register', '/sign-in', '/forgot-password']) {
    await page.goto(path);
    expect(await widerThanScreen(page)).toBeLessThanOrEqual(0);
  }
});

test('no page of an account scrolls sideways, on a phone as on a desktop', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
  await page.request.post('/api/sessions', { data: { email: user.email, password } });
  const room = (await (
    await page.request.post('/api/rooms', { data: { name: 'Sideways check' } })
  ).json()) as { id: string };
  const paths = ['/bets', '/analysis', '/record', '/account', '/wallet', '/rooms'];
  for (const path of [...paths, `/rooms/${room.id}`, `/rooms/${room.id}/matches`]) {
    await page.goto(path);
    expect(await widerThanScreen(page), path).toBeLessThanOrEqual(0);
  }
});
