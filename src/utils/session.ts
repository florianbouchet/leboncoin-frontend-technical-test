/**
 * Session de démonstration : l'id du compte connecté, dans un cookie.
 * Ce n'est PAS une authentification (aucun mot de passe, cookie lisible par le navigateur) :
 * c'est un sélecteur de compte, pour tester l'appli avec chacun des utilisateurs de l'API.
 * Le cookie (et non le localStorage) permet au middleware de rediriger AVANT l'affichage de la page.
 */
export const SESSION_COOKIE = 'lbc_user_id'
export const LOGIN_PATH = '/connexion'

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30

/** Page de connexion, avec la page demandée pour y revenir ensuite (rien pour l'accueil, la destination par défaut). */
export function loginUrl(requestedPath: string): string {
  return requestedPath === '/' ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(requestedPath)}`
}

/** « 12 » → 12 ; tout ce qui n'est pas un entier strictement positif → null. */
export function parseUserId(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const id = Number(trimmed)
  return id > 0 && Number.isSafeInteger(id) ? id : null
}

/** Valeur brute du cookie de session, côté navigateur. */
export function readSessionCookie(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const prefix = `${SESSION_COOKIE}=`
  return document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length)
}

// Composants à prévenir quand la session change (voir useLoggedUserId).
const listeners = new Set<() => void>()

export function subscribeToSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function writeCookie(value: string, maxAge: number) {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; secure' : ''
  document.cookie = `${SESSION_COOKIE}=${value}; path=/; max-age=${maxAge}; samesite=lax${secure}`
  listeners.forEach((listener) => listener())
}

export function logIn(userId: number): void {
  writeCookie(String(userId), MAX_AGE_SECONDS)
}

export function logOut(): void {
  writeCookie('', 0)
}
