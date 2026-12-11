/**
 * Panne simulée (bonus 2), choisie dans l'en-tête de l'appli et appliquée par request(),
 * le seul point d'appel HTTP : toute l'appli (nouvelles tentatives, erreurs, retour arrière)
 * réagit comme face à une vraie panne. En mémoire seulement : un rechargement de page la désactive.
 */
export type NetworkSimulation = 'normal' | 'unreachable' | 'server-error' | 'slow'

export const SLOW_DELAY_MS = 3_000

let current: NetworkSimulation = 'normal'
const listeners = new Set<() => void>()

export function getNetworkSimulation(): NetworkSimulation {
  return current
}

export function setNetworkSimulation(mode: NetworkSimulation): void {
  if (mode === current) return
  current = mode
  listeners.forEach((listener) => listener())
}

export function subscribeToNetworkSimulation(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
