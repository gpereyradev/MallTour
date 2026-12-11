import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/browser',
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: { executablePath: process.env.MALLTOUR_CHROMIUM || undefined },
  },
  webServer: {
    command: 'npm run dev -- --host localhost --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: {
      VITE_SUPABASE_URL: 'https://mall-tour-test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_browser_fixture',
    },
  },
})
