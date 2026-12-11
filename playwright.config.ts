import { defineConfig, devices } from '@playwright/test'

// Parcours de bout en bout contre les deux VRAIS serveurs (json-server + build de production Next.js).
// Ports dédiés : ne gêne pas un `npm run dev` / `npm run start-server` déjà lancé.
const API_PORT = 3105
const APP_PORT = 3100
const CI = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'e2e',
  // Les parcours partagent la même base (copie jetable de db.json) : un seul à la fois.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      url: `http://localhost:${API_PORT}/users`,
      reuseExistingServer: false,
    },
    {
      // NEXT_PUBLIC_API_URL est inscrite au build : build dédié, pointé sur l'API de test.
      command: `npm run build && npx next start -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}/connexion`,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
      timeout: 240_000,
      reuseExistingServer: !CI,
    },
  ],
})
