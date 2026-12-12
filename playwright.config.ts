import { defineConfig, devices } from '@playwright/test'

// Parcours de bout en bout contre les deux VRAIS serveurs (json-server + build de production Next.js).
// Adresse IPv4 explicite : dans un conteneur Linux, json-server peut n'écouter que sur ::1 alors que le fetch du
// serveur Next résout localhost en 127.0.0.1 (le rendu serveur échouait en CI, le navigateur essayant les deux).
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
      url: `http://127.0.0.1:${API_PORT}/users`,
      reuseExistingServer: false,
    },
    {
      // NEXT_PUBLIC_API_URL est inscrite au build : build dédié, pointé sur l'API de test.
      command: `npm run build && npx next start -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}/connexion`,
      env: { NEXT_PUBLIC_API_URL: `http://127.0.0.1:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
      timeout: 240_000,
      reuseExistingServer: !CI,
    },
  ],
})
