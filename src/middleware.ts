import { NextResponse, type NextRequest } from 'next/server'
import { LOGIN_PATH, parseUserId, SESSION_COOKIE } from './utils/session'

/**
 * Exécuté avant chaque page : sans session, redirection vers /connexion
 * (avec la page demandée en `next`), sans afficher la page une fraction de seconde.
 */
export function middleware(request: NextRequest): NextResponse {
  const userId = parseUserId(request.cookies.get(SESSION_COOKIE)?.value)
  const { pathname, search } = request.nextUrl
  const onLoginPage = pathname === LOGIN_PATH

  if (userId === null && !onLoginPage) {
    const loginUrl = new URL(LOGIN_PATH, request.url)
    loginUrl.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (userId !== null && onLoginPage) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Liste explicite des pages. Une expression régulière d'exclusion (« tout sauf _next et les fichiers »)
  // laissait passer la page d'accueil sans session : chargement infini.
  matcher: ['/', '/conversations/:path*', '/connexion'],
}
