import { expect, test } from '@playwright/test';

test('a visitor can see the odds, and is asked to sign in to bet', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Bet against people, not the house',
  );
  // The last one is far from starting, so its market stays open.
  const upcoming = page
    .getByRole('listitem')
    .filter({ has: page.getByText('4 markets') })
    .last();
  await upcoming.getByRole('button').first().click();
  const slip = page.getByRole('complementary', { name: 'Bet slip' });
  await expect(slip).toBeFocused();
  await expect(slip).toContainText('Match winner');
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

test('no public page scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/games', '/register']) {
    await page.goto(path);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  }
});
