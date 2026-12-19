import { expect, type Page } from '@playwright/test';
import { aliasOf, createAccount, openSession, signIn, test } from './support';

test.describe.configure({ timeout: 120_000 });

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
  await expect(host).toHaveURL('/');
  await openRoom(host, 'Friday chess');
  const invite = await host.getByLabel('Invite link').inputValue();

  // Signing in returns the friend to the invite.
  await friend.goto(invite);
  await friend.getByRole('link', { name: 'Sign in' }).click();
  await signIn(friend, friendUser.email);
  await expect(friend.getByRole('heading', { name: 'Friday chess' })).toBeVisible();
  await friend.getByRole('button', { name: 'Join room' }).click();
  // Members see each other's alias, never the username.
  const [hostAlias, friendAlias] = [await aliasOf(host), await aliasOf(friend)];
  await expect(friend.getByRole('list', { name: 'Members' })).toContainText(hostAlias);
  await expect(friend.getByRole('list', { name: 'Members' })).not.toContainText(hostUser.username);
  await expect(friend.getByLabel('Invite link')).toHaveCount(0);

  // The camera starts off, for privacy.
  await expect(host.getByLabel('Camera on')).not.toBeChecked();
  await host.getByLabel('Camera on').check();
  await host.getByRole('button', { name: 'Join call' }).click();
  await expect(host.getByRole('status').first()).toHaveText('1 in the call', { timeout: 20_000 });

  // The lobby learns from LiveKit's webhook that the host is in the call, without a reload.
  await expect(
    friend.getByRole('list', { name: 'Members' }).getByRole('listitem').first(),
  ).toContainText('Host, in the call', { timeout: 10_000 });

  await friend.getByLabel('Camera on').check();
  await friend.getByRole('button', { name: 'Join call' }).click();
  await expectMovingVideos(host, 2);
  await expectMovingVideos(friend, 2);

  // During a call the chat counts new messages, and a challenge brings the match back.
  await friend.getByRole('button', { name: 'Chat' }).click();
  await friend.getByRole('textbox', { name: 'Message' }).fill('Ready?');
  await friend.getByRole('button', { name: 'Send' }).click();
  await host.getByRole('button', { name: 'Chat, 1 new' }).click();
  await expect(host.getByRole('log')).toContainText('Ready?');
  await friend.getByRole('button', { name: 'Match', exact: true }).click();
  await friend.getByRole('button', { name: 'Challenge 1 player' }).click();
  await expect(host.getByRole('button', { name: 'Accept' })).toBeVisible();
  await friend.getByRole('button', { name: 'Cancel match' }).click();
  await expect(host.getByText('The match was cancelled before it started.')).toBeVisible();

  // The host manages members without leaving the call.
  await host.getByRole('button', { name: 'Members' }).click();
  await expect(host.getByRole('button', { name: `Remove ${friendAlias}` })).toBeVisible();
  await host.getByRole('button', { name: 'Match', exact: true }).click();

  // The host sees what the friend switches off.
  const friendTile = host.getByRole('listitem').filter({ hasText: friendAlias });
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
  await expect(page).toHaveURL('/');
  await openRoom(page, 'No camera');

  await page.getByLabel('Camera on').check();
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
  await expect(page).toHaveURL('/');
});
