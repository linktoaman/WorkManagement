import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: { baseURL, headless: true, trace: 'on', screenshot: 'on', video: 'on' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [{
    command: 'bash support/start-foundation.sh',
    cwd: '.',
    url: `${baseURL}/`,
    reuseExistingServer: false,
    timeout: 180000,
    stdout: 'pipe',
  }],
});
