import { expect } from '@playwright/test';
import { openSession, password, test } from './support';

test('a player follows their profit and loss over a period', async ({
  browser,
  contextOptions,
  extraHTTPHeaders,
}) => {
  const players = [];
  for (let index = 0; index < 2; index++) {
    const { page, user } = await openSession(browser, { ...contextOptions, extraHTTPHeaders });
    await page.request.post('/api/sessions', { data: { email: user.email, password } });
    players.push(page);
  }
  const [ada, tunde] = players as [(typeof players)[0], (typeof players)[0]];
  await ada.goto('/analysis');
  await expect(ada.getByText('Nothing was settled in this period.')).toBeVisible();

  // Ada wins a game of chess and then loses a smaller one.
  for (const [stake, loser] of [
    [100_000, tunde],
    [30_000, ada],
  ] as const) {
    const terms = { game: 'CHESS', clockMinutes: 5, stake, matchNow: false };
    const posted = await ada.request.post('/api/lobby/challenges', { data: terms });
    const { roomId } = (await posted.json()) as { roomId: string };
    const latest = await ada.request.get(`/api/rooms/${roomId}/matches/latest`);
    const { match } = (await latest.json()) as { match: { id: string } };
    await expect(await tunde.request.post(`/api/lobby/challenges/${match.id}/seats`)).toBeOK();
    await expect(await loser.request.post(`/api/matches/${match.id}/resignations`)).toBeOK();
  }

  await ada.goto('/bets');
  await ada.getByRole('link', { name: 'Profit and loss' }).click();
  const week = ada.getByRole('region', { name: 'Last 7 days' });
  await expect(week).toContainText('+₦700');
  await expect(ada.getByRole('definition').filter({ hasText: '+₦1,000' })).toBeVisible();
  await expect(ada.getByRole('definition').filter({ hasText: '−₦300' })).toBeVisible();
  await expect(ada.getByRole('row', { name: /^Chess/ })).toContainText('+₦700');

  // The keyboard reads the same points as the pointer.
  const graph = week.getByRole('slider', { name: 'Running profit, last 7 days' });
  await expect(graph).toHaveAttribute('aria-valuetext', /: \+₦700, 2 settled in this step$/);
  await graph.press('ArrowLeft');
  await expect(graph).toHaveAttribute('aria-valuetext', /: ₦0, 0 settled in this step$/);

  for (const [tab, name] of [
    ['Day', 'Last 24 hours'],
    ['Month', 'Last 30 days'],
    ['Year', 'Last 365 days'],
  ] as const) {
    await ada.getByRole('navigation', { name: 'Period' }).getByRole('link', { name: tab }).click();
    await expect(ada.getByRole('region', { name })).toContainText('+₦700');
  }
  const width = ada.viewportSize()!.width;
  expect(await ada.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

  await tunde.goto('/analysis?period=day');
  await expect(tunde.getByRole('region', { name: 'Last 24 hours' })).toContainText('−₦700');
});
