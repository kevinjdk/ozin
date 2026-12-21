import { defineConfig, devices } from '@playwright/test';

/** Dirección de una aplicación ya en marcha que sirve web y API juntas, como la imagen de Docker (la usa el CI). */
const deployedUrl = process.env['E2E_BASE_URL'];

/**
 * Recorridos completos contra la aplicación real, con OZIN_ADMIN_EMAIL y OZIN_ADMIN_PASSWORD definidos (ver README).
 * Sin E2E_BASE_URL necesita el backend en :8080, y el frontend de desarrollo lo levanta Playwright.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env['CI'] ? 1 : 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: deployedUrl ?? 'http://localhost:4300',
    locale: 'es-EC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: deployedUrl
    ? undefined
    : {
        command: 'npm start',
        url: 'http://localhost:4300',
        reuseExistingServer: true,
        timeout: 240_000,
      },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
