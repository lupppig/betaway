import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { createAccount, password, test } from './support';

test.describe.configure({ timeout: 120_000 });

async function signIn(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** A separate browser session, because each user needs their own cookies. */
async function openSession(browser: Browser, options: BrowserContextOptions) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  return { page, user: await createAccount(page.request) };
}

async function openRoom(page: Page, name: string) {
  await page.goto('/rooms');
  await page.getByLabel('Room name').fill(name);
  await page.getByRole('button', { name: 'Open room' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** Passes once every video is receiving new frames, so a frozen or black tile fails. */
async function expectMovingVideos(page: Page, count: number) {
  const videos = page.getByRole('list', { name: 'People in the call' }).locator('video');
  await expect(videos).toHaveCount(count, { timeout: 20_000 });
  const times = () =>
    videos.evaluateAll((all) => all.map((video) => (video as HTMLVideoElement).currentTime));
  await expect(async () => {
    const before = await times();
    await page.waitForTimeout(500);
    const after = await times();
    expect(after.every((time, index) => time > before[index]!)).toBe(true);
  }).toPass({ timeout: 20_000 });
}

test('two players meet in a call through an invite link', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
  isMobile,
}) => {
  test.skip(isMobile, 'Encoding video is slow, and the call does not depend on screen size.');
  const options = { ...contextOptions, extraHTTPHeaders };
  const { page: host, user: hostUser } = await openSession(browser, options);
  const { page: friend, user: friendUser } = await openSession(browser, options);

  await host.goto('/sign-in');
  await signIn(host, hostUser.email);
  await expect(host).toHaveURL('/home');
  await openRoom(host, 'Friday chess');
  const invite = await host.getByLabel('Invite link').inputValue();

  // Signing in returns the friend to the invite.
  await friend.goto(invite);
  await friend.getByRole('link', { name: 'Sign in' }).click();
  await signIn(friend, friendUser.email);
  await expect(friend.getByRole('heading', { name: 'Friday chess' })).toBeVisible();
  await friend.getByRole('button', { name: 'Join room' }).click();
  await expect(friend.getByRole('list', { name: 'Members' })).toContainText(hostUser.username);
  await expect(friend.getByLabel('Invite link')).toHaveCount(0);

  await host.getByRole('button', { name: 'Join call' }).click();
  await expect(host.getByRole('status').first()).toHaveText('1 in the call', { timeout: 20_000 });

  // The lobby learns from LiveKit's webhook that the host is in the call.
  await expect(async () => {
    await friend.reload();
    await expect(friend.getByRole('listitem').filter({ hasText: hostUser.username })).toContainText(
      'In the call',
      { timeout: 1_000 },
    );
  }).toPass({ timeout: 15_000 });

  await friend.getByRole('button', { name: 'Join call' }).click();
  await expectMovingVideos(host, 2);
  await expectMovingVideos(friend, 2);

  // The host sees what the friend switches off.
  const friendTile = host.getByRole('listitem').filter({ hasText: friendUser.username });
  await friend.getByRole('button', { name: 'Mute' }).click();
  await expect(friendTile).toContainText('Muted');
  await friend.getByRole('button', { name: 'Turn off camera' }).click();
  await expect(friendTile.locator('video')).toHaveCount(0);
  await friend.getByRole('button', { name: 'Turn on camera' }).click();
  await expectMovingVideos(host, 2);

  await friend.getByRole('button', { name: 'Leave call' }).click();
  await expect(friend.getByRole('button', { name: 'Join call' })).toBeVisible();
  await expect(friendTile).toHaveCount(0);

  // Closing the room ends the call for someone who is still in it.
  await friend.getByRole('button', { name: 'Join call' }).click();
  await expectMovingVideos(friend, 2);
  await host.getByRole('button', { name: 'Leave call' }).click();
  await host.getByRole('button', { name: 'Close room' }).click();
  await host.getByRole('button', { name: 'Close room' }).click();
  await expect(host).toHaveURL('/rooms');
  await expect(friend.getByRole('heading', { name: 'You cannot open this room' })).toBeVisible();

  await friend.goto(invite);
  await expect(friend.getByRole('heading', { name: 'You cannot use this invite' })).toBeVisible();
});

test('a call works without camera or microphone permission', async ({ page }) => {
  // The test browser always allows devices, so this does what choosing "Block" does.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  const user = await createAccount(page.request);
  await page.goto('/sign-in');
  await signIn(page, user.email);
  await expect(page).toHaveURL('/home');
  await openRoom(page, 'No camera');

  await page.getByRole('button', { name: 'Join call' }).click();
  await expect(page.getByText('Your browser is blocking your microphone.')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText('Your browser is blocking your camera.')).toBeVisible();
  await expect(page.getByRole('status').first()).toHaveText('1 in the call');
});

test('signing in never sends a user to another site', async ({ page }) => {
  const user = await createAccount(page.request);
  await page.goto('/sign-in?next=//example.com/rooms');
  await signIn(page, user.email);
  await expect(page).toHaveURL('/home');
});
