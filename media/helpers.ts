import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { translate, type Lang, type MessageKey } from '../front/src/i18n/messages'

export const OUTPUT_DIR = path.join(__dirname, 'output')

/** Langues à capturer : LANGS=fr,en (défaut) ou LANGS=fr. */
export const PHOTO_LANGS: Lang[] = (process.env.LANGS ?? 'fr,en')
  .split(',')
  .map((l) => l.trim())
  .filter((l): l is Lang => l === 'fr' || l === 'en')

export const VIDEO_LANG: Lang = process.env.VIDEO_LANG === 'en' ? 'en' : 'fr'

/** Libellé de l'interface, tiré des traductions du front (toujours à jour). */
export const label = (lang: Lang, key: MessageKey): string => translate(lang, key)

// ---------------------------------------------------------------------------
// Données de démo
// ---------------------------------------------------------------------------

/**
 * Compte démo des captures : un vrai compte (pas d'invité), pour éviter le
 * bandeau « mode anonyme » sur chaque image. Créé au premier lancement dans
 * la base locale, puis réutilisé (préférences et swipes réinitialisés).
 */
const DEMO_ACCOUNT = {
  email: process.env.DEMO_EMAIL ?? 'media-demo@example.com',
  password: process.env.DEMO_PASSWORD ?? 'media-demo-2026',
  firstName: 'Alex',
  lastName: 'Martin',
}

/** Profil type crédible : anglophone, IA / dev, budget raisonnable. */
export const DEMO_PREFERENCES = {
  scoring: {
    countries: ['Canada', 'Japan', 'South Korea', 'Australia', 'Ireland', 'Sweden', 'Netherlands', 'New Zealand'],
    languages: ['English'],
    studyFields: ['Artificial Intelligence', 'Machine Learning', 'Software Development', 'Web Development'],
    budgetMax: 3000,
    userGpa: 3.2,
    semesterPref: 'any',
    wantsDoubleDiploma: false,
    erasmusPref: 'any',
    strictMode: false,
  },
  notes: {
    foodPref: 'Street food, cuisine asiatique',
    socialPref: 'Grande ville, vie étudiante active',
    climatePref: 'Quatre saisons, pas trop chaud',
    housingType: 'Résidence universitaire',
  },
}

export interface Tokens {
  accessToken: string
  refreshToken: string
}

const auth = (tokens: Tokens) => ({ Authorization: `Bearer ${tokens.accessToken}` })

async function expectOk(res: { ok(): boolean; status(): number; text(): Promise<string> }, what: string) {
  if (!res.ok()) throw new Error(`${what} : HTTP ${res.status()} ${await res.text()}`)
}

/** Connexion au compte démo, créé s'il n'existe pas encore. */
export async function demoLogin(request: APIRequestContext): Promise<Tokens> {
  const login = await request.post('/api/auth/login', {
    data: { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
  })
  if (login.ok()) return (await login.json()) as Tokens
  const register = await request.post('/api/auth/register', { data: DEMO_ACCOUNT })
  await expectOk(register, 'Création du compte démo')
  return (await register.json()) as Tokens
}

/** Compte invité temporaire (utilisé par la vidéo, qui montre ce parcours). */
export async function guestLogin(request: APIRequestContext): Promise<Tokens> {
  const res = await request.post('/api/auth/guest')
  await expectOk(res, 'Connexion invité')
  return (await res.json()) as Tokens
}

export async function deleteGuest(request: APIRequestContext, tokens: Tokens): Promise<void> {
  await request.delete('/api/auth/guest', { headers: auth(tokens) }).catch(() => undefined)
}

export async function savePreferences(
  request: APIRequestContext,
  tokens: Tokens,
  overrides: Partial<(typeof DEMO_PREFERENCES)['scoring']> = {},
): Promise<void> {
  const res = await request.put('/api/preferences', {
    headers: auth(tokens),
    data: { ...DEMO_PREFERENCES, scoring: { ...DEMO_PREFERENCES.scoring, ...overrides } },
  })
  await expectOk(res, 'Enregistrement des préférences')
}

/**
 * Remet le compte dans un état connu : préférences démo, puis quelques
 * swipes pour que l'accueil affiche un Top 1 et le top 8 des badges.
 */
export async function resetDemoData(request: APIRequestContext, tokens: Tokens): Promise<void> {
  await savePreferences(request, tokens)
  await expectOk(await request.delete('/api/swipes', { headers: auth(tokens) }), 'Remise à zéro des swipes')

  const deckRes = await request.get('/api/ranking/deck?limit=12', { headers: auth(tokens) })
  await expectOk(deckRes, 'Lecture du paquet')
  const deck = (await deckRes.json()) as { cards: { university: { id: string } }[] }
  const ids = deck.cards.map((c) => c.university.id)

  const plan: [number, 'superlike' | 'like' | 'pass'][] = [
    [0, 'superlike'],
    [1, 'like'],
    [2, 'like'],
    [3, 'pass'],
    [4, 'like'],
  ]
  for (const [index, action] of plan) {
    const id = ids[index]
    if (id === undefined) continue
    const res = await request.put(`/api/swipes/${id}`, { headers: auth(tokens), data: { action } })
    await expectOk(res, `Swipe ${action}`)
  }
}

/** Export du back (CSV / Excel), enregistré tel quel dans output/exports. */
export async function saveExport(
  request: APIRequestContext,
  tokens: Tokens,
  options: { kind: 'catalog' | 'swipes'; format: 'csv' | 'xlsx'; lang: Lang },
): Promise<string> {
  const query = new URLSearchParams(options).toString()
  const res = await request.get(`/api/export/universities?${query}`, { headers: auth(tokens) })
  await expectOk(res, 'Export')
  const file = path.join(OUTPUT_DIR, 'exports', `${options.kind}-${options.lang}.${options.format}`)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, await res.body())
  return file
}

// ---------------------------------------------------------------------------
// Navigateur
// ---------------------------------------------------------------------------

/**
 * Prépare la page avant tout chargement : langue de l'interface et, si
 * fourni, refresh token (l'app reprend la session toute seule au démarrage).
 * `tabOnly` : sessionStorage, comme le fait l'app pour un invité.
 */
export async function prepare(page: Page, lang: Lang, tokens?: Tokens, tabOnly = false): Promise<void> {
  await page.addInitScript(
    ({ lang, refreshToken, tabOnly }) => {
      localStorage.setItem('campusmatch.lang', lang)
      if (refreshToken !== null) {
        ;(tabOnly ? sessionStorage : localStorage).setItem('campusmatch.refreshToken', refreshToken)
      }
    },
    { lang, refreshToken: tokens?.refreshToken ?? null, tabOnly },
  )
}

/** Attend la fin des requêtes et le décodage des images visibles. */
export async function settle(page: Page, extraMs = 400): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page
    .waitForFunction(() => document.querySelector('.animate-spin') === null, null, {
      timeout: 10_000,
    })
    .catch(() => undefined)
  await page.evaluate(async () => {
    const imgs = Array.from(document.images).filter((img) => {
      const r = img.getBoundingClientRect()
      return r.bottom > 0 && r.top < window.innerHeight
    })
    await Promise.all(imgs.map((img) => img.decode().catch(() => undefined)))
  })
  await page.waitForTimeout(extraMs)
}

export async function shot(
  page: Page,
  name: string,
  options: { fullPage?: boolean; target?: Locator } = {},
): Promise<void> {
  const file = path.join(OUTPUT_DIR, 'photos', `${name}.png`)
  const common = { path: file, caret: 'hide' as const, scale: 'device' as const }
  if (options.target !== undefined) {
    await options.target.screenshot({ ...common, animations: 'disabled' })
  } else {
    await page.screenshot({ ...common, fullPage: options.fullPage ?? false })
  }
}

/** Carte du dessus de la pile de swipe (pas celle d'arrière-plan). */
export const topSwipeCard = (page: Page): Locator =>
  page.locator('[class*="h-[600px]"] > div:not([aria-hidden]) > div').first()

/**
 * Glisse la carte du dessus de (dx, dy). Avec `release: false`, la souris
 * reste enfoncée : la carte est figée en plein geste, le temps d'une capture.
 * Le seuil de décision est à 110 px : rester en dessous pour ne rien enregistrer.
 */
export async function dragCard(
  page: Page,
  dx: number,
  dy: number,
  { release = true, steps = 18 }: { release?: boolean; steps?: number } = {},
): Promise<void> {
  const card = topSwipeCard(page)
  const box = await card.boundingBox()
  if (box === null) throw new Error('Carte de swipe introuvable')
  // Zone de texte de la carte (sous le carrousel photo, dont les flèches sont des boutons).
  const x = box.x + box.width / 2
  const y = box.y + box.height * 0.62
  await page.mouse.move(x, y, { steps: 6 })
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps })
  if (release) await page.mouse.up()
}
