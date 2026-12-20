import { expect } from '@playwright/test';
import { openSession, password, test } from './support';

test('a player makes simulated deposits and withdrawals', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
  await page.request.post('/api/sessions', { data: { email: user.email, password } });
  const balance = page.getByRole('banner').getByRole('link', { name: /^Wallet:/ });
  const amount = page.getByLabel('Amount, in naira');

  await page.goto('/wallet');
  // Commas appear as the amount is typed, and the caret stays where the person is typing.
  // Keys pressed before React has taken over the page are lost, so type until they land.
  await expect(async () => {
    await amount.fill('');
    await amount.pressSequentially('1250000');
    await expect(amount).toHaveValue('1,250,000', { timeout: 1_000 });
  }).toPass();
  // Backspace just after a comma takes the digit before it.
  await amount.press('Home');
  await amount.press('ArrowRight');
  await amount.press('ArrowRight');
  await amount.press('Backspace');
  await expect(amount).toHaveValue('250,000');
  await amount.press('ArrowRight');
  await amount.press('Delete');
  await expect(amount).toHaveValue('20,000');
  // Typing in the middle keeps typing in the middle as the commas move.
  await amount.pressSequentially('91');
  await expect(amount).toHaveValue('2,910,000');
  await amount.fill('');
  await amount.pressSequentially('128.02');
  await expect(amount).toHaveValue('128.02');
  // Kobo stop at two digits, and typing among them keeps the caret where it was.
  await amount.press('End');
  await amount.press('ArrowLeft');
  await amount.press('ArrowLeft');
  await amount.pressSequentially('91');
  await expect(amount).toHaveValue('128.91');
  await amount.fill('₦7,500');
  await expect(amount).toHaveValue('7,500');
  await amount.fill('');
  for (const refused of ['50', '128.02', '1e3', '250000']) {
    await amount.fill(refused);
    await page.getByRole('button', { name: 'Deposit', exact: true }).click();
    await expect(page.getByText('Enter a whole amount from ₦100 to ₦100,000.')).toBeVisible();
    await amount.fill('');
  }

  await amount.fill('5,000');
  await page.getByRole('button', { name: 'Deposit', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Simulated payment' })).toBeVisible();
  await expect(page.getByText('No real money moves.')).toBeVisible();
  // Leaving the page keeps the payment waiting.
  await page.getByRole('link', { name: 'Back to wallet' }).click();
  await expect(page.getByText('Deposit of ₦5,000')).toBeVisible();
  await expect(balance).toContainText('₦10,000');
  // The balance from before the approval arrives after it, and must not replace the new one.
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/wallet', async (route) => {
    const response = await route.fetch();
    await released;
    await route.fulfill({ response }).catch(() => undefined);
  });
  const held = page.waitForRequest('**/api/wallet');
  await page.getByRole('link', { name: 'Continue' }).click();
  await held;
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Deposit approved.')).toBeVisible();
  await expect(balance).toContainText('₦15,000');
  const late = page.waitForResponse('**/api/wallet');
  release();
  await (await late).finished();
  await page.waitForTimeout(300);
  await expect(balance).toContainText('₦15,000');
  await page.unroute('**/api/wallet');

  await page.getByRole('link', { name: 'Back to wallet' }).click();
  await amount.fill('90000');
  await page.getByRole('button', { name: 'Withdraw', exact: true }).click();
  await expect(page.getByText('You do not have enough test money.')).toBeVisible();
  await amount.fill('2000');
  await page.getByRole('button', { name: 'Withdraw', exact: true }).click();
  await expect(balance).toContainText('₦13,000');
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByText('Withdrawal declined.')).toBeVisible();
  await expect(balance).toContainText('₦15,000');

  await page.getByRole('link', { name: 'Back to wallet' }).click();
  await expect(
    page.getByRole('list', { name: 'Transactions' }).getByRole('listitem'),
  ).toContainText([
    'Withdrawal returned',
    'Withdrawal (simulated)',
    'Deposit (simulated)',
    'Test money added',
  ]);
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
});
