import { defineConfig, devices } from '@playwright/test'

/**
 * Génération des visuels de démo (captures + vidéos).
 * Ce n'est PAS une suite de tests : Playwright sert ici de robot de capture.
 *
 *   npm run media          → tout (photos + vidéos)
 *   npm run media:photos   → captures PNG seulement
 *   npm run media:videos   → vidéos WebM seulement
 *
 * Le back et le front sont démarrés automatiquement s'ils ne tournent pas
 * déjà (sinon les serveurs existants sont réutilisés).
 */
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5173'

const MOBILE_VIEWPORT = { width: 393, height: 852 } // iPhone 14/15 Pro, plein écran
const DESKTOP_VIEWPORT = { width: 1440, height: 900 }
const VIDEO_DESKTOP_VIEWPORT = { width: 1280, height: 800 }

export default defineConfig({
  testDir: '.',
  outputDir: './output/.runs',
  // Un seul worker : les captures partagent le compte démo.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 240_000,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    colorScheme: 'light',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'off',
  },
  webServer: [
    {
      command: 'npm run dev:back',
      cwd: '..',
      port: 3000,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev:front',
      cwd: '..',
      url: BASE_URL,
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
  projects: [
    {
      name: 'photos-mobile',
      testMatch: 'photos.spec.ts',
      grep: /@mobile/,
      use: {
        ...devices['iPhone 14 Pro'],
        defaultBrowserType: 'chromium',
        viewport: MOBILE_VIEWPORT,
        deviceScaleFactor: 3,
      },
    },
    {
      name: 'photos-desktop',
      testMatch: 'photos.spec.ts',
      grep: /@desktop/,
      use: { viewport: DESKTOP_VIEWPORT, deviceScaleFactor: 2 },
    },
    {
      name: 'video-mobile',
      testMatch: 'videos.spec.ts',
      grep: /@mobile/,
      use: {
        ...devices['iPhone 14 Pro'],
        defaultBrowserType: 'chromium',
        viewport: MOBILE_VIEWPORT,
        // L'enregistrement vidéo de Playwright se fait en pixels CSS (le DPR
        // est ignoré) : la vidéo mobile sort donc en 393×852.
        deviceScaleFactor: 1,
        video: { mode: 'on', size: MOBILE_VIEWPORT },
      },
    },
    {
      name: 'video-desktop',
      testMatch: 'videos.spec.ts',
      grep: /@desktop/,
      use: {
        viewport: VIDEO_DESKTOP_VIEWPORT,
        deviceScaleFactor: 1,
        video: { mode: 'on', size: VIDEO_DESKTOP_VIEWPORT },
      },
    },
  ],
})
