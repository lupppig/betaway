import { expect, type Page } from '@playwright/test';
import { matchPanel as panel, openRoom, test } from './support';

test.describe.configure({ timeout: 120_000 });

const square = (page: Page, name: string) =>
  panel(page).getByRole('button', { name: new RegExp(`^${name}\\b`) });

async function open(pages: Page[], game: string) {
  const [host, ...guests] = pages as [Page, ...Page[]];
  await panel(host).getByText(game, { exact: true }).click();
  await panel(host)
    .getByRole('button', { name: /^Challenge \d players? for ₦500$/ })
    .click();
  for (const guest of guests) {
    await panel(guest).getByRole('button', { name: 'Accept and stake ₦500' }).click();
  }
  await panel(host)
    .getByRole('button', { name: `Start with ${pages.length} players` })
    .click();
}

/** Puts the players in the order they move in, which is random. */
async function inOrder(pages: Page[], yourTurn: string): Promise<[Page, Page]> {
  const [a, b] = pages as [Page, Page];
  await expect(async () => {
    const turns = await Promise.all(pages.map((page) => panel(page).getByText(yourTurn).count()));
    expect(turns.reduce((sum, count) => sum + count, 0)).toBe(1);
  }).toPass();
  return (await panel(a).getByText(yourTurn).count()) === 1 ? [a, b] : [b, a];
}

async function expectNoSideScroll(page: Page) {
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
}

test('two players finish a staked game of chess', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const pages = await openRoom(browser, { ...contextOptions, extraHTTPHeaders }, ['Ada', 'Tunde']);
  await open(pages, 'Chess');
  const [white, black] = await inOrder(pages, 'Your move.');
  const move = async (page: Page, from: string, to: string) => {
    await expect(panel(page)).toContainText('Your move.');
    await square(page, from).click();
    await square(page, to).click();
  };

  // An illegal target only clears the choice.
  await square(white, 'e2').click();
  await expect(square(white, 'e4')).toHaveAccessibleName('e4, you can move here');
  await square(white, 'e5').click();
  await expect(square(white, 'e4')).toHaveAccessibleName('e4');

  await move(white, 'f2', 'f3');
  // The board keeps the focus when the turn changes, so arrow keys go on working.
  await expect(panel(white)).not.toContainText('Your move.');
  await expect(square(white, 'f3')).toBeFocused();
  await move(black, 'e7', 'e5');
  await expect(square(white, 'e5')).toHaveAccessibleName('e5, black pawn');
  await move(white, 'g2', 'g4');
  await expectNoSideScroll(white);
  await move(black, 'd8', 'h4');

  await expect(panel(black).getByRole('heading', { name: 'You win.' })).toBeVisible();
  await expect(panel(white)).toContainText('By checkmate.');
  await expect(panel(black).getByRole('list', { name: 'Scores' })).toContainText('Wins ₦1,000');
  await expect(white.getByRole('list', { name: 'Past matches' })).toContainText('Chess: ');
});

test('a draw in checkers returns both stakes', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const pages = await openRoom(browser, { ...contextOptions, extraHTTPHeaders }, ['Ada', 'Tunde']);
  await open(pages, 'Checkers');
  const [dark, light] = await inOrder(pages, 'Your move.');

  // The keyboard works too: arrow keys move over the board, and Enter chooses.
  await square(dark, 'c3').focus();
  await dark.keyboard.press('Enter');
  await dark.keyboard.press('ArrowUp');
  await dark.keyboard.press('ArrowRight');
  await dark.keyboard.press('Enter');
  await expect(square(light, 'd4')).toHaveAccessibleName('d4, dark man');
  await square(light, 'f6').click();
  await square(light, 'e5').click();
  await expect(panel(dark)).toContainText('You must capture.');
  await square(dark, 'd4').click();
  await square(dark, 'f6').click();
  await expect(square(light, 'e5')).toHaveAccessibleName('e5');

  await panel(light).getByRole('button', { name: 'Offer draw' }).click();
  await panel(dark).getByRole('button', { name: 'Accept draw' }).click();
  for (const page of pages) {
    await expect(panel(page).getByRole('heading', { name: 'Draw.' })).toBeVisible();
    await expect(panel(page)).toContainText('Gets ₦500 back');
    await expect(page.getByRole('list', { name: 'Past matches' })).toContainText('½');
  }
});

test('three players play Ludo until two resign', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const names = ['Ada', 'Tunde', 'Chidi'];
  const pages = await openRoom(browser, { ...contextOptions, extraHTTPHeaders }, names);
  await open(pages, 'Ludo');

  let rolls = 0;
  while (rolls < 12) {
    for (const page of pages) {
      const roll = panel(page).getByRole('button', { name: 'Roll', exact: true });
      const token = panel(page).getByRole('button', { name: /^Move You, token/ });
      if (await token.first().isVisible()) {
        // The last move may still be on its way, and takes the token away when it arrives.
        await token
          .first()
          .click({ force: true, timeout: 2_000 })
          .catch(() => undefined);
      } else if (await roll.isVisible()) {
        await roll.click();
        rolls++;
      }
    }
  }
  await expect(panel(pages[0]!).getByRole('status').first()).toContainText(
    /rolled ([1-6]|a third six)/,
  );
  await expectNoSideScroll(pages[0]!);

  for (const page of pages.slice(1)) {
    await panel(page).getByRole('button', { name: 'Resign' }).click();
    await panel(page).getByRole('button', { name: 'Confirm resignation' }).click();
  }
  await expect(panel(pages[0]!).getByRole('heading', { name: 'You win.' })).toBeVisible();
  await expect(panel(pages[0]!).getByRole('list', { name: 'Scores' })).toContainText('Wins ₦1,500');
});
