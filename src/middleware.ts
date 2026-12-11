import { NextResponse, type NextRequest } from 'next/server'
import { LOGIN_PATH, loginUrl, parseUserId, SESSION_COOKIE } from './utils/session'

/**
 * Exécuté avant chaque page : sans session, redirection vers /connexion
 * (avec la page demandée en `next`), sans afficher la page une fraction de seconde.
 */
export function middleware(request: NextRequest): NextResponse {
  const userId = parseUserId(request.cookies.get(SESSION_COOKIE)?.value)
  const { pathname, search } = request.nextUrl
  const onLoginPage = pathname === LOGIN_PATH

  if (userId === null && !onLoginPage) {
    return NextResponse.redirect(new URL(loginUrl(`${pathname}${search}`), request.url))
  }

  // Pas de redirection d'un compte déjà connecté depuis /connexion : c'est la page qui le fait, côté
  // navigateur. Si le serveur et le navigateur ne voyaient pas la même session, deux règles opposées
  // se renverraient la page sans fin (constaté pendant un audit Lighthouse).

  return NextResponse.next()
}

export const config = {
  // Liste explicite des pages. Une expression régulière d'exclusion (« tout sauf _next et les fichiers »)
  // laissait passer la page d'accueil sans session : chargement infini.
  matcher: ['/', '/conversations/:path*', '/connexion'],
}
