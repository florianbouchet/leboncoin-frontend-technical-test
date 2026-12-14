import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Parcours principaux, dans un vrai navigateur, contre les vrais serveurs (desktop et mobile).

/** Règles axe dans le vrai navigateur : contrastes de couleur compris (impossible dans jsdom). */
async function expectNoAccessibilityViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id} (${nodes.length})`)).toEqual([])
}

async function logIn(page: Page, userId: number) {
  await page.goto('/connexion')
  await page.getByLabel('Identifiant du compte').fill(String(userId))
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible()
}

/** Texte unique : les parcours desktop et mobile partagent la même base. */
const unique = (label: string) => `${label} ${Date.now()}`

test('sans session, la connexion est demandée, puis la liste des conversations s’affiche', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/connexion')
  await expectNoAccessibilityViolations(page)

  await logIn(page, 1)
  const cards = page.getByRole('listitem')
  await expect(cards).toHaveCount(3)
  await expect(page.getByText('Thibaut', { exact: true })).toHaveCount(1) // en-tête seulement, jamais dans la liste
  await expectNoAccessibilityViolations(page)
})

test('un message envoyé apparaît avec son heure, et sa conversation remonte en tête de liste', async ({ page }) => {
  await logIn(page, 1)
  await page.getByRole('link', { name: /Patrick/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Patrick - Vous' })).toBeVisible()

  const body = unique('Bonjour Patrick')
  await page.getByLabel('Votre message').fill(body)
  await page.getByLabel('Votre message').press('Enter')
  const bubble = page.getByRole('listitem').filter({ hasText: body })
  await expect(bubble).toBeVisible()
  await expect(bubble.locator('time')).toHaveText(/^\d{2}:\d{2}$/)
  await expectNoAccessibilityViolations(page)

  await page.getByRole('link', { name: 'Retour aux conversations' }).click()
  await expect(page.getByRole('listitem').first()).toContainText('Patrick')
})

test('bonus 1 : créer une conversation, puis y écrire', async ({ page }, testInfo) => {
  // Un compte et un interlocuteur sans conversation commune, différents par format (base partagée).
  const [account, recipient] = testInfo.project.name === 'desktop' ? [2, 'Patrick'] : [3, 'Elodie']
  await logIn(page, account)

  await page.getByRole('link', { name: 'Nouvelle conversation' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nouvelle conversation' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByRole('button', { name: new RegExp(recipient) }).click()
  await expect(page.getByRole('heading', { level: 1, name: `${recipient} - Vous` })).toBeVisible()

  const body = unique('Première prise de contact')
  await page.getByLabel('Votre message').fill(body)
  await page.getByRole('button', { name: 'Envoyer' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: body })).toBeVisible()
})

test('bonus 2 : un envoi pendant une panne reste « Non envoyé », puis part une seule fois avec « Réessayer »', async ({ page }) => {
  await logIn(page, 1)
  await page.getByRole('link', { name: /Jeremie/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeremie - Vous' })).toBeVisible()

  await page.getByRole('combobox', { name: 'Réseau' }).selectOption('unreachable')
  const body = unique('Pendant la panne')
  await page.getByLabel('Votre message').fill(body)
  await page.getByLabel('Votre message').press('Enter')
  // Dans la zone des messages : Next.js a sa propre zone role="alert" (annonce du titre de page).
  const messages = page.getByRole('log', { name: 'Messages' })
  await expect(messages.getByRole('alert')).toContainText('Non envoyé')
  await expectNoAccessibilityViolations(page)

  await page.getByRole('combobox', { name: 'Réseau' }).selectOption('normal')
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(messages.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText(body, { exact: true })).toHaveCount(1)

  // Vérifié côté serveur : le message n'a été enregistré qu'une fois.
  await page.reload()
  await expect(page.getByText(body, { exact: true })).toHaveCount(1)
})

test('clavier : lien d’évitement au premier Tab, focus sur le titre après une navigation', async ({ page }) => {
  await logIn(page, 1)
  await page.goto('/')

  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeInViewport()

  await page.getByRole('link', { name: /Jeremie/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Jeremie - Vous' })).toBeFocused()
})

test('rendu serveur : sans JavaScript, la liste et les messages sont déjà dans la page reçue', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  await context.addCookies([{ name: 'lbc_user_id', value: '1', url: baseURL! }])
  const page = await context.newPage()

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Jeremie/ })).toBeVisible()
  await expect(page.getByText(/Chargement/)).toHaveCount(0)

  await page.goto('/conversations/1')
  await expect(page.getByRole('heading', { level: 1, name: 'Jeremie - Vous' })).toBeVisible()
  await expect(page.getByText("Bonjour c'est le troisième message de la première conversation")).toBeVisible()

  await context.close()
})

test('temps réel : un message envoyé par l’autre participant apparaît en moins de 3 s, sans recharger la page', async ({ browser, baseURL }) => {
  // Deux navigateurs : Thibaut (compte 1) lit la conversation 1, Jeremie (compte 2) lui répond.
  const thibaut = await browser.newContext()
  const jeremie = await browser.newContext()
  await thibaut.addCookies([{ name: 'lbc_user_id', value: '1', url: baseURL! }])
  await jeremie.addCookies([{ name: 'lbc_user_id', value: '2', url: baseURL! }])
  const reader = await thibaut.newPage()
  const writer = await jeremie.newPage()

  // Flux ouvert côté lecteur avant l'envoi.
  const stream = reader.waitForResponse((response) => response.url().includes('/events?userId=1'))
  await reader.goto('/conversations/1')
  await stream
  await writer.goto('/conversations/1')

  const body = unique('Réponse en direct')
  await writer.getByLabel('Votre message').fill(body)
  await writer.getByLabel('Votre message').press('Enter')

  // Plus court que l'interrogation de secours : seul le flux peut l'amener à temps.
  await expect(reader.getByText(body)).toBeVisible({ timeout: 3_000 })

  await thibaut.close()
  await jeremie.close()
})

test('adresse inconnue : page 404 en français, avec un retour aux conversations', async ({ page }) => {
  await logIn(page, 1)

  const response = await page.goto('/page-inexistante')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByRole('link', { name: 'Retour aux conversations' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible()
})
