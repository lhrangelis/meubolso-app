import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4173/meubolso-app/';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: url,
    channel: 'chrome',
    viewport: { width: 412, height: 892 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'node scripts/serve-demo.mjs', url },
});
