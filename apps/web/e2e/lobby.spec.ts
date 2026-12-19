import { randomInt } from 'node:crypto';
import { expect } from '@playwright/test';
import { aliasOf, matchPanel, openSession, password, test } from './support';

test.describe.configure({ timeout: 60_000 });

test('a stranger takes a public challenge, and the stakes stay in escrow until it ends', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const open = async (displayName: string) => {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    return page;
  };
  // A stake of its own, because the lobby is shared with every other test.
  const stake = randomInt(101, 4_000);
  const [ada, tunde] = [await open('Ada'), await open('Tunde')];
  // Strangers see Ada's alias, never the name.
  const name = await aliasOf(ada);
  const naira = (amount: number) => `₦${new Intl.NumberFormat('en-NG').format(amount)}`;

  await ada.goto('/games?game=CHESS');
  await ada.getByLabel('Stake each').fill(String(stake));
  await ada.getByRole('button', { name: `Stake ${naira(stake)} and play` }).click();
  await expect(matchPanel(ada)).toContainText('Waiting for an opponent');
  await expect(matchPanel(ada)).toContainText(`${naira(stake)} in escrow`);

  await tunde.goto('/games?game=CHESS');
  await tunde.getByRole('button', { name: `Play ${name} at Chess for ${naira(stake)}` }).click();
  await tunde.getByRole('button', { name: `Stake ${naira(stake)}`, exact: true }).click();

  // Ada's page finds out without a reload.
  for (const page of [ada, tunde]) {
    await expect(matchPanel(page).getByRole('group', { name: 'Board' })).toBeVisible();
    await expect(matchPanel(page)).toContainText(`${naira(stake * 2)} in escrow`);
  }
  await tunde.goto('/wallet');
  await expect(tunde.getByText(naira(stake), { exact: true })).toBeVisible();
  await tunde.goBack();

  await matchPanel(tunde).getByRole('button', { name: 'Resign' }).click();
  await matchPanel(tunde)
    .getByRole('button', { name: /resign/i })
    .first()
    .click();
  await expect(matchPanel(ada).getByRole('heading', { name: 'You win.' })).toBeVisible();
  await expect(ada.getByRole('banner').getByRole('link', { name: /^Wallet:/ })).toContainText(
    naira(10_000 + stake),
  );
});

test('a player sends a challenge by link, and only someone with the link can take it', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const open = async (displayName: string) => {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    await page.request.patch('/api/accounts/me', { data: { displayName } });
    return page;
  };
  const [ada, tunde] = [await open('Ada'), await open('Tunde')];
  const name = await aliasOf(ada);
  await ada.goto('/games?game=CHESS');
  await ada.getByText('People I invite').click();
  await ada.getByRole('button', { name: 'Stake ₦500 and get a link' }).click();

  const link = await matchPanel(ada).getByLabel('Challenge link').inputValue();
  expect(link).toMatch(/^http.*\/challenge\/[0-9a-f-]{36}$/);
  const apps = matchPanel(ada).getByRole('list', { name: 'Share on' });
  for (const [app, host] of [
    ['WhatsApp', 'wa.me'],
    ['Telegram', 't.me'],
    ['X', 'x.com'],
    ['Facebook', 'www.facebook.com'],
    ['LinkedIn', 'www.linkedin.com'],
  ] as const) {
    const href = await apps.getByRole('link', { name: app, exact: true }).getAttribute('href');
    expect(new URL(href!).host).toBe(host);
    expect([...new URL(href!).searchParams.values()].join(' ')).toContain(link);
  }
  await expect(apps.getByRole('button', { name: 'Instagram' })).toBeVisible();

  await tunde.goto('/games?game=CHESS');
  await expect(tunde.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);

  // Other apps read these to show the challenge under the link.
  const visitor = await browser.newPage({ ...contextOptions, extraHTTPHeaders });
  await visitor.goto(link);
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(
    `${name} challenges you to chess`,
  );
  const tag = (property: string) =>
    visitor.locator(`meta[property="${property}"]`).getAttribute('content');
  expect(await tag('og:description')).toContain('winner takes ₦1,000');
  const image = await visitor.request.get((await tag('og:image'))!);
  expect(image.headers()['content-type']).toBe('image/png');
  await expect(visitor.getByRole('link', { name: 'Sign in to play' })).toHaveAttribute(
    'href',
    `/sign-in?next=${new URL(link).pathname}`,
  );

  await tunde.goto(link);
  await tunde.getByRole('button', { name: 'Stake ₦500 and play' }).click();
  for (const page of [ada, tunde]) {
    await expect(matchPanel(page).getByRole('group', { name: 'Board' })).toBeVisible();
  }
  await visitor.reload();
  await expect(visitor.getByText('Someone else took this challenge.')).toBeVisible();
});
