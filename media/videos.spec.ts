import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { test, type Locator, type Page } from '@playwright/test'
import type { Lang } from '../front/src/i18n/messages'
import {
  OUTPUT_DIR,
  VIDEO_LANG,
  deleteGuest,
  dragCard,
  guestLogin,
  label,
  prepare,
  savePreferences,
  settle,
  topSwipeCard,
  type Tokens,
} from './helpers'

/**
 * Vidéos de démo → media/output/videos/<nom>-<lang>.webm
 *
 * - demo-<appareil> : parcours complet (~1 min 30), sous-titres incrustés ;
 * - swipe-loop      : 3 swipes enchaînés (~8 s), à convertir en GIF.
 *
 * Le parcours démarre en mode anonyme (compte invité supprimé à la fin) :
 * le questionnaire part de zéro, comme pour un vrai premier lancement.
 * CAPTIONS=0 pour une vidéo sans sous-titres (à monter soi-même).
 */

const CAPTIONS = process.env.CAPTIONS !== '0'

const CAPTION_TEXT: Record<Lang, Record<string, string>> = {
  fr: {
    intro: 'CampusMatch — choisir son université d’échange Epitech',
    guest: 'Essai sans compte, en un clic',
    prefs: '1 · Mes critères : pays, langue, spécialités, budget, GPA…',
    swipe: '2 · Je swipe : like, pass, super like',
    keyboard: '… au doigt, à la souris ou au clavier',
    score: 'Chaque score est expliqué critère par critère',
    top8: '3 · Mon top 8 : les 8 vœux à soumettre',
    filters: 'Filtres et mode strict',
    uni: 'Fiches complètes, données réelles Epitech',
    home: 'Mon Top 1, et l’export CSV / Excel',
    lang: 'Interface français / anglais',
  },
  en: {
    intro: 'CampusMatch — pick your Epitech exchange university',
    guest: 'Try it without an account, in one click',
    prefs: '1 · My criteria: country, language, fields, budget, GPA…',
    swipe: '2 · Swipe: like, pass, super like',
    keyboard: '… with touch, mouse or keyboard',
    score: 'Every score is explained, criterion by criterion',
    top8: '3 · My top 8: the 8 wishes to submit',
    filters: 'Filters and strict mode',
    uni: 'Full university pages, real Epitech data',
    home: 'My Top 1, plus CSV / Excel export',
    lang: 'French / English interface',
  },
}

const END_CARD = {
  title: 'CampusMatch',
  stack: 'React · Vite · Tailwind · NestJS · Prisma · SQLite · PWA',
}

// ---------------------------------------------------------------------------
// Mise en scène : curseur visible, sous-titres, carton de fin
// ---------------------------------------------------------------------------

/**
 * Le navigateur headless ne dessine pas de curseur : on en injecte un (rond
 * « doigt » sur mobile, pointeur sur desktop) qui suit la souris et pulse au clic.
 * Fournit aussi window.__demo.caption(text) et window.__demo.endCard(...).
 */
async function installStage(page: Page, mobile: boolean): Promise<void> {
  await page.addInitScript(
    ({ mobile }) => {
      const css = `
        #__demo-cursor{position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0;
          transition:transform .12s ease,opacity .2s;will-change:left,top}
        #__demo-cursor.finger{width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
          background:rgba(20,33,61,.28);border:2px solid rgba(255,255,255,.9);box-shadow:0 2px 8px rgba(0,0,0,.25)}
        #__demo-cursor.arrow{width:22px;height:22px;margin:-2px 0 0 -2px;
          background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M3 2l7 19 2.5-7.5L20 11z' fill='black' stroke='white' stroke-width='1.6' stroke-linejoin='round'/></svg>") no-repeat}
        #__demo-cursor.down{transform:scale(.8)}
        #__demo-caption{position:fixed;z-index:2147483646;left:50%;bottom:${mobile ? '28px' : '40px'};
          transform:translateX(-50%) translateY(12px);opacity:0;transition:opacity .35s,transform .35s;
          max-width:${mobile ? '92vw' : '70vw'};padding:${mobile ? '10px 16px' : '14px 26px'};border-radius:14px;
          background:rgba(20,33,61,.92);color:#fff;font:600 ${mobile ? '15px' : '22px'}/1.35 system-ui,sans-serif;
          text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.3);pointer-events:none}
        #__demo-caption.on{opacity:1;transform:translateX(-50%) translateY(0)}
        #__demo-end{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;gap:18px;
          align-items:center;justify-content:center;background:#14213D;color:#fff;opacity:0;transition:opacity .6s;
          font-family:system-ui,sans-serif;text-align:center;padding:24px}
        #__demo-end.on{opacity:1}
        #__demo-end h1{margin:0;font-size:${mobile ? '40px' : '64px'};font-weight:800;letter-spacing:-.02em}
        #__demo-end h1 span{color:#E8463A}
        #__demo-end p{margin:0;font-size:${mobile ? '15px' : '22px'};opacity:.85}`

      const mount = () => {
        if (document.getElementById('__demo-style') !== null) return
        const style = document.createElement('style')
        style.id = '__demo-style'
        style.textContent = css
        document.head.append(style)
        const cursor = document.createElement('div')
        cursor.id = '__demo-cursor'
        cursor.className = mobile ? 'finger' : 'arrow'
        cursor.style.opacity = '0'
        document.body.append(cursor)
        const move = (e: MouseEvent) => {
          cursor.style.left = `${e.clientX}px`
          cursor.style.top = `${e.clientY}px`
          cursor.style.opacity = '1'
        }
        window.addEventListener('mousemove', move, true)
        window.addEventListener('mousedown', (e) => (move(e), cursor.classList.add('down')), true)
        window.addEventListener('mouseup', () => cursor.classList.remove('down'), true)
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount)
      else mount()

      ;(window as unknown as { __demo: unknown }).__demo = {
        caption(text: string | null) {
          let el = document.getElementById('__demo-caption')
          if (el === null) {
            el = document.createElement('div')
            el.id = '__demo-caption'
            document.body.append(el)
          }
          if (text === null) return el.classList.remove('on')
          el.textContent = text
          void el.offsetWidth
          el.classList.add('on')
        },
        endCard(title: string, stack: string) {
          const el = document.createElement('div')
          el.id = '__demo-end'
          const [a, b] = [title.slice(0, 6), title.slice(6)]
          el.innerHTML = `<h1>${a}<span>${b}</span></h1><p>${stack}</p>`
          document.body.append(el)
          requestAnimationFrame(() => el.classList.add('on'))
        },
      }
    },
    { mobile },
  )
}

class Director {
  constructor(
    readonly page: Page,
    readonly lang: Lang,
  ) {}

  beat(ms = 900) {
    return this.page.waitForTimeout(ms)
  }

  async caption(key: string | null, holdMs = 0) {
    if (!CAPTIONS) return
    const text = key === null ? null : CAPTION_TEXT[this.lang][key]
    await this.page.evaluate((t) => (window as unknown as { __demo: { caption(t: string | null): void } }).__demo.caption(t), text ?? null)
    if (holdMs > 0) await this.beat(holdMs)
  }

  /** Déplacement visible jusqu'à l'élément, petite pause, clic. */
  async click(target: Locator, { pause = 250 }: { pause?: number } = {}) {
    await target.scrollIntoViewIfNeeded()
    const box = await target.boundingBox()
    if (box === null) throw new Error(`Élément invisible : ${target.toString()}`)
    await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 })
    await this.beat(pause)
    await this.page.mouse.down()
    await this.beat(90)
    await this.page.mouse.up()
  }

  async type(target: Locator, text: string) {
    await this.click(target)
    await target.pressSequentially(text, { delay: 85 })
  }

  /** Défilement progressif (molette), centré sur la page ou sur `over`. */
  async scroll(dy: number, over?: Locator) {
    const box = over === undefined ? null : await over.boundingBox()
    const vp = this.page.viewportSize()!
    await this.page.mouse.move(box ? box.x + box.width / 2 : vp.width / 2, box ? box.y + box.height / 2 : vp.height / 2, { steps: 10 })
    const step = 40 * Math.sign(dy)
    for (let done = 0; Math.abs(done) < Math.abs(dy); done += step) {
      await this.page.mouse.wheel(0, step)
      await this.page.waitForTimeout(16)
    }
    await this.beat(400)
  }

  async endCard(holdMs = 3500) {
    await this.caption(null)
    await this.page.evaluate(
      ({ title, stack }) =>
        (window as unknown as { __demo: { endCard(a: string, b: string): void } }).__demo.endCard(title, stack),
      END_CARD,
    )
    await this.beat(holdMs)
  }
}

async function saveVideo(page: Page, file: string): Promise<void> {
  const video = page.video()
  await page.close()
  if (video === null) throw new Error('Vidéo non activée pour ce projet (voir playwright.config.ts)')
  const target = path.join(OUTPUT_DIR, 'videos', file)
  mkdirSync(path.dirname(target), { recursive: true })
  await video.saveAs(target)
}

// ---------------------------------------------------------------------------
// Scénarios
// ---------------------------------------------------------------------------

async function fullDemo(page: Page, request: Parameters<typeof guestLogin>[0], device: 'mobile' | 'desktop') {
  const lang = VIDEO_LANG
  const d = new Director(page, lang)
  const t = (key: Parameters<typeof label>[1]) => label(lang, key)
  const mobile = device === 'mobile'
  let guest: Tokens | null = null

  await installStage(page, mobile)
  await prepare(page, lang)

  try {
    // Intro : écran de connexion, accès anonyme.
    await page.goto('/login')
    await settle(page)
    await d.caption('intro', 2200)
    await d.caption('guest')
    const guestResponse = page.waitForResponse((r) => r.url().endsWith('/auth/guest') && r.ok())
    await d.click(page.getByRole('button', { name: t('auth.guest.button') }))
    guest = (await (await guestResponse).json()) as Tokens
    await page.waitForURL((url) => url.pathname === '/')
    await settle(page)
    await d.beat(1200)

    // 1 · Questionnaire.
    await d.click(page.locator('header a[href="/preferences"]'))
    const fieldsets = page.locator('form fieldset')
    await fieldsets.first().waitFor()
    await settle(page)
    await d.caption('prefs')

    // Ordre du formulaire : pays, langues, spécialisations (voir PreferencesPage).
    const pickBySearch = async (fieldset: Locator, queries: string[]) => {
      const search = fieldset.locator('input[type="search"]')
      for (const q of queries) {
        await d.type(search, q)
        await d.beat(250)
        await d.click(fieldset.locator('button[aria-pressed="false"]').first(), { pause: 150 })
        await search.fill('')
      }
    }
    await pickBySearch(fieldsets.nth(0), ['Canada', 'Japan', 'Korea', 'Netherlands', 'Sweden'])
    await d.click(fieldsets.nth(1).getByRole('button', { name: lang === 'fr' ? /anglais/i : /english/i }))
    await pickBySearch(fieldsets.nth(2), ['Artificial', 'Machine', 'Software Dev', 'Web'])

    const numbers = page.locator('form input[type="number"]')
    await d.type(numbers.nth(0), '3000')
    await d.type(numbers.nth(1), '3.2')
    await d.beat(600)
    await d.click(page.locator('form button[type="submit"]'))

    // 2 · Swipe.
    await page.waitForURL('**/swipe')
    await topSwipeCard(page).waitFor()
    await settle(page)
    await d.caption('swipe')
    await d.beat(800)
    await dragCard(page, 190, -15, { steps: 28 })
    await d.beat(900)
    await settle(page, 200)
    await dragCard(page, -190, -10, { steps: 28 })
    await d.beat(900)
    await settle(page, 200)
    await dragCard(page, 10, -200, { steps: 28 })
    await d.beat(900)
    await d.caption('keyboard')
    await page.keyboard.press('ArrowRight')
    await d.beat(1200)

    await d.caption('score')
    await d.click(page.getByRole('button', { name: t('swipeCard.expand') }))
    await d.beat(800)
    await d.scroll(500, topSwipeCard(page))
    await d.beat(1500)
    await d.click(page.getByRole('button', { name: t('swipeCard.collapse') }))
    await d.beat(500)

    // 3 · Top 8.
    await d.click(page.locator('header a[href="/top8"]'))
    const first = page.locator('ol > li').first()
    await first.waitFor()
    await settle(page)
    await d.caption('top8', 1800)
    await d.click(first.getByRole('button', { name: t('top8.scoreDetail') }))
    await d.beat(2200)
    await d.caption('filters')
    await d.click(page.getByRole('button', { name: t('filters.title') }))
    await d.beat(1500)
    await d.click(page.getByRole('button', { name: t('filters.title') }))
    await d.click(page.getByRole('switch', { name: t('strict.label') }).first())
    await settle(page)
    await d.beat(1500)
    await d.scroll(mobile ? 900 : 600)
    await d.beat(800)

    // Fiche université.
    await d.caption('uni')
    await d.click(page.locator('ol > li a[href^="/universities/"]').first())
    await page.locator('article h1').waitFor()
    await settle(page)
    await d.beat(1200)
    await d.scroll(mobile ? 1200 : 900)
    await d.beat(1200)

    // Accueil, Top 1, langue.
    await d.click(page.locator('header a[href="/"]').last())
    await settle(page)
    await d.caption('home', 2000)
    await d.scroll(mobile ? 1000 : 500)
    await d.beat(1000)
    await d.scroll(-2000)
    await d.caption('lang')
    const other = lang === 'fr' ? 'en' : 'fr'
    await d.click(page.locator('header [role="group"]').getByRole('button', { name: other, exact: true }))
    await d.beat(1800)
    await d.click(page.locator('header [role="group"]').getByRole('button', { name: lang, exact: true }))
    await d.beat(600)

    await d.endCard()
  } finally {
    await saveVideo(page, `demo-${device}-${lang}.webm`)
    if (guest !== null) await deleteGuest(request, guest)
  }
}

test('démo complète mobile @mobile', async ({ page, request }) => {
  await fullDemo(page, request, 'mobile')
})

test('démo complète desktop @desktop', async ({ page, request }) => {
  await fullDemo(page, request, 'desktop')
})

test('boucle de swipe (pour GIF) @mobile', async ({ page, request }) => {
  const guest = await guestLogin(request)
  try {
    await savePreferences(request, guest)
    await installStage(page, true)
    await prepare(page, VIDEO_LANG, guest, true)
    await page.goto('/swipe')
    await topSwipeCard(page).waitFor()
    await settle(page)
    await page.mouse.move(196, 700)
    await page.waitForTimeout(500)
    for (const [dx, dy] of [
      [190, -15],
      [-190, -10],
      [10, -200],
    ] as const) {
      await dragCard(page, dx, dy, { steps: 30 })
      await page.waitForTimeout(700)
      await settle(page, 200)
    }
    await page.waitForTimeout(400)
  } finally {
    await saveVideo(page, `swipe-loop-${VIDEO_LANG}.webm`)
    await deleteGuest(request, guest)
  }
})
