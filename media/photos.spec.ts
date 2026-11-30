import { test } from '@playwright/test'
import {
  PHOTO_LANGS,
  dragCard,
  demoLogin,
  label,
  prepare,
  resetDemoData,
  saveExport,
  settle,
  shot,
  topSwipeCard,
  type Tokens,
} from './helpers'

/**
 * Captures de démo → media/output/photos/<lang>-<nn>-<nom>-<appareil>.png
 * Numérotées dans l'ordre conseillé de présentation.
 */

let tokens: Tokens

test.beforeAll(async ({ playwright }, testInfo) => {
  const request = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
  tokens = await demoLogin(request)
  await resetDemoData(request, tokens)
  await request.dispose()
})

for (const lang of PHOTO_LANGS) {
  const name = (n: string, device: 'mobile' | 'desktop') => `${lang}-${n}-${device}`

  test.describe(`mobile ${lang} @mobile`, () => {
    test.beforeEach(async ({ page }) => prepare(page, lang, tokens))

    test('swipe : carte en plein geste (like, super like, pass)', async ({ page }) => {
      await page.goto('/swipe')
      await topSwipeCard(page).waitFor()
      await settle(page)
      await shot(page, name('01-swipe-repos', 'mobile'))

      // En dessous du seuil de 110 px : la carte penche et se teinte, sans décision.
      const gestures = [
        ['02-swipe-like', 78, -6],
        ['03-swipe-superlike', 6, -78],
        ['04-swipe-pass', -78, -6],
      ] as const
      for (const [file, dx, dy] of gestures) {
        await dragCard(page, dx, dy, { release: false })
        await page.waitForTimeout(150)
        await shot(page, name(file, 'mobile'))
        await page.mouse.move(page.viewportSize()!.width / 2, 400, { steps: 4 })
        await page.mouse.up()
        await page.waitForTimeout(400)
      }
    })

    test('swipe : carte dépliée avec le détail du score', async ({ page }) => {
      await page.goto('/swipe')
      await topSwipeCard(page).waitFor()
      await page.getByRole('button', { name: label(lang, 'swipeCard.expand') }).click()
      await settle(page)
      await shot(page, name('05-swipe-detail', 'mobile'))
    })

    test('accueil avec le Top 1', async ({ page }) => {
      await page.goto('/')
      await settle(page, 800)
      await shot(page, name('06-accueil', 'mobile'))
    })

    test('top 8', async ({ page }) => {
      await page.goto('/top8')
      await page.locator('ol > li').first().waitFor()
      await settle(page)
      await shot(page, name('07-top8', 'mobile'))
      await shot(page, name('07-top8-complet', 'mobile'), { fullPage: true })
    })

    test('questionnaire', async ({ page }) => {
      await page.goto('/preferences')
      await page.locator('form fieldset').first().waitFor()
      await settle(page)
      await shot(page, name('08-preferences', 'mobile'))
    })

    test('fiche université', async ({ page }) => {
      await page.goto('/top8')
      await page.locator('ol > li a[href^="/universities/"]').first().click()
      await page.locator('article h1').waitFor()
      await settle(page, 800)
      await shot(page, name('09-fiche', 'mobile'))
    })
  })

  test.describe(`desktop ${lang} @desktop`, () => {
    test.beforeEach(async ({ page }) => prepare(page, lang, tokens))

    test('top 8 avec filtres et détail du score', async ({ page }) => {
      await page.goto('/top8')
      const first = page.locator('ol > li').first()
      await first.waitFor()

      await page.getByRole('button', { name: label(lang, 'filters.fromPrefs') }).click()
      await page.getByRole('button', { name: label(lang, 'filters.title') }).click()
      await settle(page)
      await shot(page, name('10-top8-filtres', 'desktop'))

      // Le panneau de filtres refermé, on ouvre le détail du score de la 1re carte.
      await page.getByRole('button', { name: label(lang, 'filters.title') }).click()
      await first.getByRole('button', { name: label(lang, 'top8.scoreDetail') }).click()
      await settle(page)
      await shot(page, name('11-top8', 'desktop'))
      await shot(page, name('12-score-detail', 'desktop'), { target: first })
    })

    test('swipe', async ({ page }) => {
      await page.goto('/swipe')
      await topSwipeCard(page).waitFor()
      await settle(page)
      await dragCard(page, 100, -10, { release: false })
      await page.waitForTimeout(150)
      await shot(page, name('13-swipe-like', 'desktop'))
      await page.mouse.move(720, 450, { steps: 4 })
      await page.mouse.up()
    })

    test('fiche université', async ({ page }) => {
      await page.goto('/top8')
      await page.locator('ol > li a[href^="/universities/"]').first().click()
      await page.locator('article h1').waitFor()
      await settle(page, 800)
      await shot(page, name('14-fiche', 'desktop'))
      await shot(page, name('14-fiche-complete', 'desktop'), { fullPage: true })
    })

    test('accueil', async ({ page }) => {
      await page.goto('/')
      await settle(page, 800)
      await shot(page, name('15-accueil', 'desktop'))
    })

    test('questionnaire', async ({ page }) => {
      await page.goto('/preferences')
      await page.locator('form fieldset').first().waitFor()
      await settle(page)
      await shot(page, name('16-preferences', 'desktop'), { fullPage: true })
    })

    test('aide', async ({ page }) => {
      await page.goto('/help')
      await settle(page)
      await shot(page, name('17-aide', 'desktop'))
    })

    test('connexion (avec accès anonyme)', async ({ page }) => {
      await page.context().clearCookies()
      await page.addInitScript(() => localStorage.removeItem('campusmatch.refreshToken'))
      await page.goto('/login')
      await settle(page)
      await shot(page, name('18-connexion', 'desktop'))
    })

    test('exports CSV / Excel', async ({ request }) => {
      // À ouvrir dans Excel pour la capture (lignes colorées vert / or / rouge).
      await saveExport(request, tokens, { kind: 'swipes', format: 'xlsx', lang })
      await saveExport(request, tokens, { kind: 'catalog', format: 'xlsx', lang })
    })
  })
}
