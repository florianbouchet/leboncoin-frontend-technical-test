export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'invalid-response' | 'validation'

/** Erreur lisible par l'interface, quelle que soit la cause technique. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }

  /** Vaut-il la peine de réessayer automatiquement ? (réseau, délai dépassé, erreur serveur) */
  get isRetryable(): boolean {
    if (this.kind === 'network' || this.kind === 'timeout') return true
    return this.kind === 'http' && (this.status ?? 0) >= 500
  }
}

export function messageForStatus(status: number): string {
  if (status === 404) return 'Élément introuvable.'
  if (status === 400) return 'La demande est invalide.'
  if (status === 401 || status === 403) return "Vous n'avez pas accès à cet élément."
  if (status >= 500) return 'Le service est momentanément indisponible. Réessayez dans un instant.'
  return 'Une erreur inattendue est survenue.'
}
