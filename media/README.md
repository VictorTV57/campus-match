# media/ — génération des visuels de CampusMatch

Ce dossier ne fait pas partie de l'application. Il contient un **robot de
capture Playwright** qui produit les photos et vidéos de démo utilisées pour
présenter CampusMatch dans un portfolio. Ce n'est **pas une suite de tests** :
un « test » ici = une scène à capturer.

## Le projet en bref

CampusMatch aide un étudiant Epitech à choisir son université d'échange de
4ᵉ année (Tek4) et à produire ses **8 vœux classés** :

1. **Questionnaire** de préférences (pays, langues, spécialisations, budget,
   GPA, durée, double diplôme, Erasmus+, places) + notes personnelles hors score.
2. **Score de compatibilité** 0–100 %, détaillé critère par critère.
3. **Swipe** façon Tinder (like / pass / super like ; doigt, souris ou clavier).
4. **Top 8** ajusté par les swipes, avec filtres et **mode strict**.

Données réelles copiées depuis l'API Epitech `mya.epitech.eu` dans SQLite.
Stack : React (Vite) + Tailwind en PWA (`front/`), NestJS + Prisma + SQLite
(`back/`), auth JWT. Interface FR / EN, mode anonyme (compte invité temporaire).
Voir le [README racine](../README.md) et [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).

## Lancer

Depuis la racine du dépôt (Chromium installé une fois : `npx playwright install chromium`) :

```bash
npm run media          # tout (~5 min)
npm run media:photos   # captures PNG (~1,5 min)
npm run media:videos   # vidéos WebM (~3 min)
```

Le back (port 3000) et le front (port 5173) sont démarrés automatiquement par
`webServer` s'ils ne tournent pas ; sinon les serveurs existants sont réutilisés.
Prérequis : base synchronisée (`npm run prisma:migrate` puis `npm run sync`).

| Variable | Défaut | Effet |
|---|---|---|
| `LANGS` | `fr,en` | Langues des photos |
| `VIDEO_LANG` | `fr` | Langue des vidéos (`fr` ou `en`) |
| `CAPTIONS` | `1` | `0` = vidéos sans sous-titres incrustés |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | compte démo local | Compte utilisé pour les photos |
| `BASE_URL` | `http://localhost:5173` | URL du front |

## Fichiers

| Fichier | Rôle |
|---|---|
| `playwright.config.ts` | 4 projets : `photos-mobile` (393×852, DPR 3), `photos-desktop` (1440×900, DPR 2), `video-mobile` (393×852), `video-desktop` (1280×800). Les tags `@mobile` / `@desktop` dans les titres de test aiguillent vers le bon projet. |
| `helpers.ts` | Compte démo, profil de préférences `DEMO_PREFERENCES`, remise à zéro + swipes de départ, injection de session, attente de stabilité (`settle`), capture (`shot`), glissé de carte (`dragCard`). |
| `photos.spec.ts` | Une scène par capture, numérotées dans l'ordre de présentation conseillé. |
| `videos.spec.ts` | Démo complète (mobile + desktop) et boucle de swipe courte (pour GIF). Mise en scène : curseur visible, sous-titres, carton de fin. Textes dans `CAPTION_TEXT` et `END_CARD`. |

## Sortie : `media/output/` (versionné, sauf `.runs/`)

- `photos/<lang>-<nn>-<scène>-<mobile|desktop>.png`
- `videos/demo-mobile-<lang>.webm`, `demo-desktop-<lang>.webm`, `swipe-loop-<lang>.webm`
- `exports/*.xlsx` : exports Excel du back, à ouvrir dans Excel pour la capture
  (lignes colorées) — non capturable par le navigateur.
- `.runs/` : artefacts bruts de Playwright (traces d'erreur, vidéos intermédiaires).

## Les photos une par une

20 captures par langue ; le préfixe `<lang>-` (`fr-` / `en-`) est omis
ci-dessous. Le numéro suit l'ordre de présentation conseillé ; ★ = à
privilégier pour un portfolio.

**Mobile** (1179×2556, iPhone 14 Pro, à placer dans un cadre de téléphone)

| Fichier | Écran | Ce que ça montre |
|---|---|---|
| `01-swipe-repos-mobile` | Swipe | La pile de cartes au repos : photo, score, tags, aperçu du score. |
| `02-swipe-like-mobile` ★ | Swipe | Carte glissée à droite, teinte verte et badge **LIKE** — l'image « concept » / vignette. |
| `03-swipe-superlike-mobile` | Swipe | Carte glissée vers le haut, teinte jaune et badge **SUPER**. |
| `04-swipe-pass-mobile` | Swipe | Carte glissée à gauche, teinte rouge et badge **PASS**. |
| `05-swipe-detail-mobile` | Swipe | Carte dépliée (« Plus d'infos ») : détail du score et sections de la fiche. |
| `06-accueil-mobile` | Accueil | Carte **Top 1** et raccourcis vers les pages. |
| `07-top8-mobile` | Top 8 | Le haut du classement (rang, score, tags). |
| `07-top8-complet-mobile` | Top 8 | Page entière : les 8 vœux d'un coup (image très haute, à recadrer). |
| `08-preferences-mobile` | Préférences | Le haut du questionnaire prérempli (pays, langues). |
| `09-fiche-mobile` | Fiche université | Carrousel photo, tags et début des sections. |

**Desktop** (2880×1800, fenêtre 1440×900 en DPR 2)

| Fichier | Écran | Ce que ça montre |
|---|---|---|
| `10-top8-filtres-desktop` | Top 8 | Panneau de filtres ouvert, rempli depuis les préférences (pastilles actives). |
| `11-top8-desktop` ★ | Top 8 | Le classement avec le détail du score déplié sur le n° 1 — « le résultat ». |
| `12-score-detail-desktop` ★ | Top 8 (recadré) | Gros plan sur la carte n° 1 : barres par critère, poids (×5, ×3…), critères « non comptés ». Montre que l'algorithme est explicable. |
| `13-swipe-like-desktop` | Swipe | Le geste like côté desktop (souris). |
| `14-fiche-desktop` ★ | Fiche université | Haut de fiche : grand carrousel, tags, lien vers mya. |
| `14-fiche-complete-desktop` | Fiche université | Page entière : cours, logement, coût de la vie, démarches. |
| `15-accueil-desktop` | Accueil | Top 1, raccourcis, avertissement et bloc d'export CSV / Excel. |
| `16-preferences-desktop` | Préférences | Questionnaire entier (page complète) : critères de score, mode strict, notes personnelles. |
| `17-aide-desktop` | Aide | La page d'aide intégrée. |
| `18-connexion-desktop` | Connexion | Formulaire de connexion et accès **anonyme** (« Continuer sans compte »). |

Sélection conseillée pour un portfolio (5–7 images) : 02, 11 ou 10, 12,
14, 08 ou 16, plus une capture Excel faite à la main depuis `exports/`.

## Données de démo

- **Photos** : un vrai compte, « Alex Martin » (`media-demo@example.com`),
  créé au premier lancement dans la base locale puis réutilisé. À chaque
  lancement, ses préférences sont réécrites et ses swipes remis à zéro, puis
  5 swipes sont rejoués (super like, likes, un pass) pour que l'accueil
  affiche un Top 1 et le top 8 des badges. Un vrai compte évite le bandeau
  « mode anonyme » sur chaque image.
- **Vidéos** : compte **invité** créé par le clic « Continuer sans compte »
  (le parcours anonyme fait partie de la démo), supprimé en fin de scène.
  Le questionnaire part donc de zéro.

## Pièges connus (à lire avant de modifier)

- **Vidéo et DPR** : l'enregistrement vidéo de Playwright se fait en pixels
  CSS et ignore `deviceScaleFactor`. Une `size` plus grande que le viewport
  donne une page dans un coin et du gris autour. Garder `video.size` = viewport.
- **Seuil de swipe** : une carte est décidée au-delà de 110 px
  (`THRESHOLD` dans `front/src/components/SwipeCard.tsx`) ; le badge apparaît
  dès ~69 px. Les photos « en plein geste » glissent de 78 px souris enfoncée,
  puis relâchent **sous le seuil** pour ne rien enregistrer. Les vidéos
  glissent de 190 px pour décider réellement.
- **Libellés** : les boutons sont trouvés par leur texte via
  `translate()` de `front/src/i18n/messages.ts` (fonction `label`) — un
  changement de traduction est suivi automatiquement. Exception : après la
  bascule FR → EN dans la vidéo, les libellés changent ; le sélecteur de
  langue est donc ciblé par structure (`header [role="group"]`).
- **Ordre du questionnaire codé en dur** dans `videos.spec.ts` : `fieldset`
  0 = pays, 1 = langues, 2 = spécialisations ; `input[type=number]` 0 = budget,
  1 = GPA. Réorganiser `PreferencesPage.tsx` impose d'adapter ces index.
- **Carte de swipe** : `topSwipeCard` cible le conteneur `h-[600px]` de
  `SwipePage.tsx`. Changer cette classe casse le sélecteur.
- **`beforeAll`** : le fixture `request` y est interdit ; passer par
  `playwright.request.newContext({ baseURL })`.
- **Un seul worker** : les scènes photo partagent le compte démo.
- **Session injectée** : `prepare()` écrit le refresh token
  (`campusmatch.refreshToken`) et la langue (`campusmatch.lang`) avant le
  chargement ; l'app reprend la session seule. Si ces clés changent dans
  `front/src/api/client.ts` ou `front/src/i18n/i18n.ts`, mettre à jour `prepare()`.

## Ajouter une scène

1. Dans `photos.spec.ts`, ajouter un `test(...)` dans le `describe` mobile ou
   desktop (le tag du `describe` choisit le projet).
2. `page.goto(...)`, attendre un élément clé, `await settle(page)`, puis
   `await shot(page, name('<nn>-<scène>', '<appareil>'))` (option
   `fullPage: true` ou `target: locator` pour un recadrage).
3. Lancer `npx playwright test -c media/playwright.config.ts -g "<titre>"`
   pour ne rejouer que cette scène.
