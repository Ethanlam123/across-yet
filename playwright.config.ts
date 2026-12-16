import { defineConfig } from '@playwright/test'

const BASE_URL = 'http://localhost:8787'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: BASE_URL },
  webServer: {
    command: 'pnpm build && pnpm wrangler dev --port 8787',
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
