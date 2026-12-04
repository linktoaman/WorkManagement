import { chromium, devices, test, type TestInfo } from '@playwright/test';

export async function openBrandedBrowser(channel: 'chrome' | 'msedge', baseURL: string, info: TestInfo) {
  const browser = await chromium.launch({ channel, headless: true }).catch((error: Error) => {
    if (/distribution .* is not found|executable doesn't exist/i.test(error.message)) {
      test.skip(true, `Install or update stable ${channel} with npx playwright install ${channel}.`);
    }
    throw error;
  });

  try {
    const { viewport, deviceScaleFactor } = devices['Desktop Chrome'];
    const context = await browser.newContext({
      baseURL, viewport, deviceScaleFactor,
      recordVideo: { dir: info.outputPath(channel) },
    });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    const page = await context.newPage();
    info.annotations.push({ type: channel, description: browser.version() });
    return {
      page,
      async close() {
        try {
          const screenshot = info.outputPath(`${channel}.png`);
          const trace = info.outputPath(`${channel}-trace.zip`);
          await page.screenshot({ path: screenshot });
          await context.tracing.stop({ path: trace });
          await context.close();
          await info.attach(`${channel} screenshot`, { path: screenshot, contentType: 'image/png' });
          await info.attach(`${channel} trace`, { path: trace, contentType: 'application/zip' });
          const video = page.video();
          if (video) await info.attach(`${channel} video`, { path: await video.path(), contentType: 'video/webm' });
        } finally {
          await browser.close();
        }
      },
    };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
