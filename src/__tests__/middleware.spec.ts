/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { config, middleware } from '../middleware'
import { SESSION_COOKIE } from '../utils/session'

function call(path: string, userId?: string) {
  const headers = userId === undefined ? undefined : { cookie: `${SESSION_COOKIE}=${userId}` }
  return middleware(new NextRequest(`http://localhost:3000${path}`, { headers }))
}

const location = (response: Response) => response.headers.get('location')

describe('middleware de session', () => {
  it('redirige vers la connexion, en gardant la page demandée', () => {
    const response = call('/conversations/3')

    expect(response.status).toBe(307)
    expect(location(response)).toBe('http://localhost:3000/connexion?next=%2Fconversations%2F3')
  })

  it("laisse passer la page de connexion quand personne n'est connecté", () => {
    expect(location(call('/connexion'))).toBeNull()
  })

  it('laisse passer les pages quand un compte est connecté', () => {
    expect(location(call('/', '1'))).toBeNull()
    expect(location(call('/conversations/3', '1'))).toBeNull()
  })

  // Pas de redirection serveur depuis /connexion : si le serveur et le navigateur ne voyaient pas la même
  // session, les deux règles se renverraient la page sans fin (/ ↔ /connexion). C'est la page de connexion,
  // côté navigateur, qui renvoie un compte déjà connecté vers l'accueil.
  it('laisse passer la page de connexion même avec une session (aucune boucle possible)', () => {
    expect(location(call('/connexion', '1'))).toBeNull()
  })

  it('traite un cookie invalide comme une absence de session', () => {
    expect(location(call('/conversations/3', 'abc'))).toBe('http://localhost:3000/connexion?next=%2Fconversations%2F3')
  })

  it("n'ajoute pas d'adresse de retour pour l'accueil, la destination par défaut", () => {
    expect(location(call('/'))).toBe('http://localhost:3000/connexion')
  })
})

// Le middleware ne sert à rien s'il ne s'exécute pas : la page d'accueil y avait échappé
// (chargement infini sans session sur la démo).
describe('pages couvertes par le middleware (matcher)', () => {
  const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url })

  it.each(['/', '/conversations/3', '/connexion', '/connexion?next=%2F'])('couvre la page %s', (url) => {
    expect(matches(url)).toBe(true)
  })

  // Les requêtes de données d'une page couverte (navigation côté navigateur) passent aussi par le middleware.
  it('couvre aussi les données de la page, utilisées par la navigation côté navigateur', () => {
    expect(matches('/_next/data/build/index.json')).toBe(true)
  })

  it.each(['/_next/static/chunks/main.js', '/favicon.ico'])(
    'ignore les fichiers %s',
    (url) => {
      expect(matches(url)).toBe(false)
    },
  )
})
