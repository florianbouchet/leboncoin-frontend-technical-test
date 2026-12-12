import { createContext, useContext, useSyncExternalStore } from 'react'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { subscribeToSession } from '../utils/session'

/** Compte lu dans le cookie par le serveur (pages rendues côté serveur), null sinon. Fourni par _app. */
export const InitialUserIdContext = createContext<number | null>(null)

/**
 * Compte connecté, relu à chaque connexion / déconnexion.
 * Côté serveur et pendant l'hydratation : la valeur lue par le serveur (identique des deux côtés,
 * donc pas d'écart d'hydratation). Page sans rendu serveur des données : null, puis la vraie valeur.
 */
export function useLoggedUserId(): number | null {
  const initialUserId = useContext(InitialUserIdContext)
  return useSyncExternalStore(subscribeToSession, getLoggedUserId, () => initialUserId)
}
