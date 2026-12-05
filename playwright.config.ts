import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);
const PORT = 4173;
const AUTH_PORT = 4174;
const browser = CI ? {} : { channel: 'msedge' };

/**
 * Tests de bout en bout sur des versions construites et servies par `vite preview` :
 * - dist-e2e (npm run build:e2e) : mode local, sans base en ligne ;
 * - dist-e2e-auth (npm run build:e2e-auth) : mode connecté, base Supabase simulée par e2e/connexion.spec.ts.
 * `npm run test:e2e` construit les deux puis lance les tests.
 * En local : Microsoft Edge déjà installé (aucun téléchargement). En CI : Chromium de Playwright.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'retain-on-failure',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  },
  webServer: [
    {
      command: `npx vite preview --outDir dist-e2e --port ${PORT} --strictPort --host 127.0.0.1 --bypass-lock`,
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
    {
      command: `npx vite preview --outDir dist-e2e-auth --port ${AUTH_PORT} --strictPort --host 127.0.0.1 --bypass-lock`,
      url: `http://127.0.0.1:${AUTH_PORT}/`,
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
  ],
  projects: [
    {
      name: 'telephone',
      testIgnore: /connexion\.spec\.ts/,
      use: { ...devices['Pixel 7'], ...browser },
    },
    {
      name: 'ordinateur',
      testIgnore: /connexion\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, ...browser },
    },
    {
      name: 'connexion',
      testMatch: /connexion\.spec\.ts/,
      // Service worker bloqué : toutes les requêtes vers la fausse base passent par page.route.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: `http://127.0.0.1:${AUTH_PORT}/`, serviceWorkers: 'block', ...browser },
    },
  ],
});
