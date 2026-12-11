const DEFAULT_API_URL = 'http://localhost:3005'

/**
 * URL de base de l'API selon l'endroit où tourne le code.
 * - Navigateur : NEXT_PUBLIC_API_URL, remplacée au build (écrite en toutes lettres exprès).
 * - Serveur Next : API_INTERNAL_URL, lue au démarrage (une URL relative ne marche pas dans Node).
 */
export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL
  }
  return process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL
}
