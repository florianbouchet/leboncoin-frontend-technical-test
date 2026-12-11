import { useSyncExternalStore } from 'react'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { subscribeToSession } from '../utils/session'

/**
 * Compte connecté, relu à chaque connexion / déconnexion.
 * Côté serveur et pendant l'hydratation : null (le HTML statique ne connaît pas le cookie),
 * puis la vraie valeur juste après : pas d'écart d'hydratation.
 */
export function useLoggedUserId(): number | null {
  return useSyncExternalStore(subscribeToSession, getLoggedUserId, () => null)
}
