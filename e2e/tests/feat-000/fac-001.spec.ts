import { expect, test, type Locator, type Page } from '@playwright/test';
import { openBrandedBrowser } from '../../support/branded-browser';
import { readFoundationSeed } from '../../support/foundation-seed';

const seed = readFoundationSeed('FAC-001');
const healthExpectation = seed.pick('healthResponses',
  seed.pick('operationalOutcomes', 'same-origin-readiness').healthResponse);

test('The workspace and service health are available from one origin', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ page, baseURL }) => {
  let shellStatus: number | undefined;
  let health: { url: string; status: number; body: string };

  await test.step('Given the pilot is running with a healthy database', async () => {
    test.skip(!process.env.E2E_DATABASE_URL, 'Provide E2E_DATABASE_URL for a disposable PostgreSQL database; SQLite is not supported.');
  });
  await test.step('When a pilot user opens the workspace and checks service health from the same origin', async () => {
    shellStatus = (await page.goto('/'))?.status();
    health = await page.evaluate(async () => {
      const response = await fetch('/api/health', { cache: 'no-store' });
      return { url: response.url, status: response.status, body: await response.text() };
    });
  });
  await test.step('Then the workspace loads and the service reports that it is ready', async () => {
    expect(shellStatus).toBe(200);
    await expect(workspaceHeading(page)).toBeVisible();
    expect(health.status).toBe(healthExpectation.status);
    expect(JSON.parse(health.body)).toEqual(healthExpectation.body);
  });
  await test.step('And neither check requires a different origin', async () => {
    const origin = new URL(baseURL!).origin;
    expect(new URL(page.url()).origin).toBe(origin);
    expect(new URL(health.url).origin).toBe(origin);
  });
});

const channels = { 'Google Chrome': 'chrome', 'Microsoft Edge': 'msedge' } as const;

test('Pilot users can operate the workspace without a mouse in Chrome and Edge', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ baseURL }, info) => {
  test.setTimeout(90_000);
  const keyboardExpectation = seed.pick('operationalOutcomes', 'keyboard-workspace');
  const browsers: Awaited<ReturnType<typeof openBrandedBrowser>>[] = [];
  const observations: Awaited<ReturnType<typeof operateWorkspace>>[] = [];

  try {
    await test.step('Given the workspace is open in the current stable release of both Chrome and Edge', async () => {
      for (const id of seed.browsers) {
        const record = seed.pick('browsers', id) as { name: keyof typeof channels; channel: string };
        expect(record.channel).toBe('stable');
        const browser = await openBrandedBrowser(channels[record.name], baseURL!, info);
        browsers.push(browser);
        await browser.page.goto('/');
        await expect(workspaceHeading(browser.page)).toBeVisible();
      }
    });
    await test.step('When a pilot user tabs through the workspace and activates its controls using only the keyboard in each browser', async () => {
      for (const { page } of browsers) observations.push(await operateWorkspace(page));
    });
    await test.step('Then keyboard focus is visible and moves in a logical order in both browsers', async () => {
      expect(observations).toHaveLength(2);
      for (const { order, indicators } of observations) {
        expect(order.join('|') === 'skip|theme|workspace').toBe(keyboardExpectation.logicalFocusOrder);
        expect(indicators.every(Boolean)).toBe(keyboardExpectation.visibleFocus);
      }
    });
    await test.step('And the skip link moves focus to the main content', async () => {
      for (const { page } of browsers) await expect(page.getByRole('main')).toBeFocused();
    });
    await test.step('And the pilot user can change the theme and activate the Workspace navigation link', async () => {
      for (const { themeChanged, workspaceActivated } of observations) {
        expect(themeChanged).toBe(keyboardExpectation.canToggleTheme);
        expect(workspaceActivated).toBe(keyboardExpectation.canActivateWorkspaceLink);
      }
    });
  } finally {
    await Promise.all(browsers.map((browser) => browser.close()));
  }
});

function workspaceHeading(page: Page) {
  return page.getByRole('heading', { name: 'Workspace', exact: true, level: 1 });
}

async function operateWorkspace(page: Page) {
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  const theme = page.getByRole('button', { name: 'Dark theme' });
  const workspace = page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Workspace', exact: true });
  const heading = workspaceHeading(page);
  const scheme = () => theme.evaluate((control) => getComputedStyle(control).colorScheme);
  const initialScheme = await scheme();
  const initialPressed = await theme.getAttribute('aria-pressed');
  const order: string[] = [];
  const indicators: boolean[] = [];

  for (const [name, control] of [['skip', skip], ['theme', theme], ['workspace', workspace]] as const) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport();
    order.push(name);
    indicators.push(await hasVisibleFocus(control));
    if (name === 'theme') await page.keyboard.press('Space');
  }

  const expectedScheme = initialPressed === 'true' ? 'light' : 'dark';
  await expect(theme).toHaveAttribute('aria-pressed', initialPressed === 'true' ? 'false' : 'true');
  const themeChanged = await scheme() === expectedScheme && initialScheme !== expectedScheme;
  await page.keyboard.press('Enter');
  await expect(heading).toBeFocused();
  const workspaceActivated = await workspace.getAttribute('aria-current') === 'page';
  for (const control of [workspace, theme, skip]) {
    await page.keyboard.press('Shift+Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Enter');
  return { order, indicators, themeChanged, workspaceActivated };
}

function hasVisibleFocus(control: Locator) {
  return control.evaluate((element) => {
    const style = getComputedStyle(element);
    return element.matches(':focus-visible') && !['none', 'hidden'].includes(style.outlineStyle)
      && parseFloat(style.outlineWidth) > 0 && !['transparent', 'rgba(0, 0, 0, 0)'].includes(style.outlineColor);
  });
}
