import { expect } from '@playwright/test';
import { openSession, password, test } from './support';

test('a player gets their own crypto address and is credited for a simulated deposit', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
  await page.request.post('/api/sessions', { data: { email: user.email, password } });
  const balance = page.getByRole('banner').getByRole('link', { name: /^Wallet:/ });

  await page.goto('/wallet');
  const section = page.locator('section').filter({ hasText: 'Deposit crypto' });
  await section.getByText('BNB Smart Chain (BEP20)').click();
  await section.getByRole('button', { name: 'Show my USDT address' }).click();
  const address = section.getByLabel('Your USDT address');
  await expect(address).toHaveText(/^SIMULATED-USDT_BSC-/);
  await expect(section).toContainText('Send only USDT on BNB Smart Chain (BEP20)');
  const shown = await address.innerText();

  // The same address every time.
  await page.reload();
  await section.getByText('BNB Smart Chain (BEP20)').click();
  await section.getByRole('button', { name: 'Show my USDT address' }).click();
  await expect(section.getByLabel('Your USDT address')).toHaveText(shown);

  await section.getByLabel('Dollars to send').fill('20');
  await section.getByRole('button', { name: 'Simulate a deposit' }).click();
  // ₦1,500 to the dollar, the sample rate.
  await expect(balance).toContainText('₦40,000');
  const deposits = page.getByRole('region', { name: 'Crypto deposits' });
  await expect(deposits).toContainText('20 USDT on BNB Smart Chain');
  await expect(deposits).toContainText('Credited');
  await expect(deposits).toContainText('+₦30,000');
});
