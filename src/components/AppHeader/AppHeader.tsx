import { useEffect, useRef, useSyncExternalStore, type ChangeEvent, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { useQueryClient } from '@tanstack/react-query'
import {
  getNetworkSimulation,
  setNetworkSimulation,
  subscribeToNetworkSimulation,
  type NetworkSimulation,
} from '../../api/networkSimulation'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { useLoggedUserId } from '../../hooks/useLoggedUserId'
import { getLoggedUserId } from '../../utils/getLoggedUserId'
import { LOGIN_PATH, loginUrl, logOut } from '../../utils/session'
import styles from './AppHeader.module.css'

const SIMULATIONS: Array<{ value: NetworkSimulation; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'unreachable', label: 'Serveur injoignable' },
  { value: 'server-error', label: 'Erreur 500' },
  { value: 'slow', label: 'Serveur lent (3 s)' },
]

/** Bandeau de session : panne simulée (bonus 2), compte connecté et déconnexion. */
export function AppHeader(): ReactElement {
  const userId = useLoggedUserId()
  const user = useCurrentUser()
  const router = useRouter()
  const queryClient = useQueryClient()
  const loggingOut = useRef(false)
  const simulation = useSyncExternalStore(subscribeToNetworkSimulation, getNetworkSimulation, () => 'normal' as const)

  // Filet de sécurité : le middleware redirige au chargement de la page, mais la session peut
  // disparaître ensuite (retour arrière après déconnexion, cookie supprimé). Sans session, les
  // requêtes ne partent jamais : on renvoie vers la connexion plutôt qu'un chargement infini.
  // Le cookie est relu ici : pendant l'hydratation, `userId` vaut encore null.
  useEffect(() => {
    if (!loggingOut.current && getLoggedUserId() === null) {
      void router.replace(loginUrl(router.asPath))
    }
  }, [userId, router])

  // Session pas encore lue (page sans rendu serveur des données) : place réservée, vide, pour que la page
  // ne soit pas poussée vers le bas à l'apparition du bandeau (décalage de mise en page, CLS).
  if (userId === null) return <div className={styles.header} aria-hidden="true" />

  function handleLogOut() {
    loggingOut.current = true
    logOut()
    // Rien de ce compte ne doit rester en mémoire après la déconnexion.
    queryClient.clear()
    void router.replace(LOGIN_PATH)
  }

  function handleSimulationChange(event: ChangeEvent<HTMLSelectElement>) {
    setNetworkSimulation(event.target.value as NetworkSimulation)
    // Effet visible tout de suite : chaque écran recharge ses données sous la nouvelle condition.
    void queryClient.invalidateQueries()
  }

  // Pseudo affiché une fois connu ; l'id si le serveur ne répond pas.
  const name = user.data?.nickname ?? (user.isError ? `compte n° ${userId}` : null)

  return (
    <header className={styles.header}>
      <label className={styles.simulation}>
        <span className={styles.simulationLabel}>Réseau</span>
        <select
          className={simulation === 'normal' ? styles.select : `${styles.select} ${styles.selectActive}`}
          value={simulation}
          onChange={handleSimulationChange}
        >
          {SIMULATIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {simulation !== 'normal' && (
        <span role="status" className={styles.simulationBadge}>
          Panne simulée
        </span>
      )}
      {name !== null && (
        <p className={styles.user}>
          <span className={styles.userPrefix}>Connecté en tant que </span>
          <strong>{name}</strong>
        </p>
      )}
      <button type="button" className={styles.logOut} onClick={handleLogOut}>
        Se déconnecter
      </button>
    </header>
  )
}
