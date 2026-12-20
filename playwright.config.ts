import { defineConfig } from '@playwright/test'

// Another checkout may be running the same tests on the default port, so the address can be moved.
const BASE_URL = process.env.BOARD_URL ?? 'http://localhost:8787'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: BASE_URL },
  webServer: {
    command: 'pnpm build && node scripts/dev-server.mjs',
    env: { PORT: new URL(BASE_URL).port },
    url: BASE_URL,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' }, grep: /@smoke/ },
    { name: 'webkit', use: { browserName: 'webkit' }, grep: /@smoke/ },
  ],
})
