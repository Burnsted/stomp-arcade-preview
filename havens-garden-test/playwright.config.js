// @ts-check
const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

const PORT = Number(process.env.HG_PORT || 8799);
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 180000,
  expect: { timeout: 30000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-evidence/playwright-results.json' }]
  ],
  outputDir: 'test-evidence/test-output',
  use: {
    baseURL: BASE + '/',
    trace: 'off',
    video: 'off',
    screenshot: 'only-on-failure',
    // Local Cloud Agent VM: system Chrome (CI installs Playwright Chromium)
    ...(require('fs').existsSync('/usr/bin/google-chrome')
      ? { launchOptions: { executablePath: '/usr/bin/google-chrome' } }
      : {})
  },
  webServer: {
    command: `node arcade/havens-garden/scripts/static-server.mjs ${PORT}`,
    url: BASE + '/index.html',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    cwd: path.join(__dirname, '../..')
  },
  projects: [
    {
      name: 'chromium-phone',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        userAgent: devices['iPhone 14'].userAgent
      }
    },
    {
      name: 'chromium-desktop',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false
      }
    }
  ]
});
