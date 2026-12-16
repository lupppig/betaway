import { randomBytes, randomInt } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';

const mailpit = `http://localhost:${process.env.MAILPIT_WEB_PORT}`;
const password = 'correct horse battery';

// Each test gets its own address, so that repeated runs do not reach the IP rate limits.
test.use({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires this form.
  extraHTTPHeaders: async ({}, use) => {
    const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
    await use({ 'X-Forwarded-For': ip });
  },
});

function newUser() {
  const username = `e2e_${randomBytes(6).toString('hex')}`;
  return { username, email: `${username}@example.com` };
}

/** Reads the link from the newest email with this subject in the development inbox. */
async function emailedLink(request: APIRequestContext, to: string, subject: string) {
  const query = new URLSearchParams({ query: `to:"${to}" subject:"${subject}"` });
  let link = '';
  await expect(async () => {
    const search = await request.get(`${mailpit}/api/v1/search?${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    expect(messages.length).toBeGreaterThan(0);
    const message = await request.get(`${mailpit}/api/v1/message/${messages[0]?.ID}`);
    const { Text } = (await message.json()) as { Text: string };
    link = /https?:\/\/\S+token=\S+/.exec(Text)?.[0] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 10_000 });
  return link;
}

test('a visitor can register, sign in, edit their profile and recover their password', async ({
  page,
  request,
}) => {
  const { username, email } = newUser();

  await page.goto('/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused();

  // Signing in is refused until the email is confirmed.
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Send a new link' })).toBeVisible();

  await page.goto(await emailedLink(request, email, 'Confirm your email'));
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/home');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(username);

  await page.getByRole('navigation').getByRole('link', { name: 'Account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(username);

  await page.getByLabel('Display name').fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Save display name' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ada Lovelace');

  // A signed-in user has no use for the sign-in page.
  await page.goto('/sign-in');
  await expect(page).toHaveURL('/home');
  await page.goto('/account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');
  await page.goto('/account');
  await expect(page).toHaveURL('/sign-in');

  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused();
  await page.goto(await emailedLink(request, email, 'Reset your Betaway password'));
  await page.getByLabel('New password').fill('a different long password');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByRole('heading', { name: 'Password changed' })).toBeFocused();
});

test('form errors appear beside their fields', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Email').fill('not an email');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Email')).toBeFocused();
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription('Enter a valid email address');
  await expect(page.getByLabel('Password', { exact: true })).toHaveAccessibleDescription(
    'At least 12 characters. Use at least 12 characters',
  );
});

test('a used or damaged link explains what to do next', async ({ page }) => {
  await page.goto('/reset-password?token=not-a-real-token');
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByRole('link', { name: 'Get a new link' })).toBeVisible();

  await page.goto('/verify-email');
  await expect(page.getByRole('heading', { name: 'This link is incomplete' })).toBeVisible();
});
