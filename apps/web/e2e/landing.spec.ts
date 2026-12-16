import { expect, test } from '@playwright/test';

test('a visitor can call the toss and then open registration', async ({ page }) => {
  await page.goto('/');
  const heads = page.getByRole('button', { name: 'Heads' });
  await heads.click();
  // A second call during the flip must not count. `force` skips waiting for it to be enabled.
  await heads.click({ force: true });
  await expect(page.getByText(/(Heads|Tails)\. You (win|lose)\./)).toBeVisible();

  const scores = await page.locator('dd').filter({ hasText: /^\d+$/ }).allTextContents();
  expect(scores.map(Number).reduce((sum, score) => sum + score)).toBe(1);

  await page.getByRole('link', { name: 'Create account' }).first().click();
  await expect(page).toHaveURL('/register');
});

test('signed-in screens send visitors to sign in', async ({ page }) => {
  for (const path of ['/home', '/live', '/account']) {
    await page.goto(path);
    await expect(page).toHaveURL('/sign-in');
  }
});

test('nothing animates for people who ask for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tails' }).click();
  await expect(page.getByText(/(Heads|Tails)\. You (win|lose)\./)).toBeVisible();
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
  );
  expect(running).toBe(0);
});

test('the tickers and reels run by themselves and pause on hover', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Touch screens have no hover.');
  await page.goto('/');
  for (const selector of ['.tape', '.reel']) {
    const moving = page.locator(selector).first();
    await expect(moving).toHaveCSS('animation-play-state', 'running');
    await page.locator('.moving', { has: page.locator(selector) }).hover();
    await expect(moving).toHaveCSS('animation-play-state', 'paused');
  }
});

test('every step fits on a short laptop screen', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/');
  for (const panel of await page.locator('.slides-track > li').all()) {
    expect(await panel.evaluate((li) => li.scrollHeight - li.clientHeight)).toBeLessThanOrEqual(0);
    const bottom = await panel.evaluate((li) => {
      const frame = li.closest('.slides-frame')!.getBoundingClientRect();
      return li.getBoundingClientRect().bottom - frame.bottom;
    });
    expect(bottom).toBeLessThanOrEqual(1);
  }
});
