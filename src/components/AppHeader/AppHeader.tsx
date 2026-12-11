import { useEffect, useRef, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { useLoggedUserId } from '../../hooks/useLoggedUserId'
import { getLoggedUserId } from '../../utils/getLoggedUserId'
import { LOGIN_PATH, logOut } from '../../utils/session'
import styles from './AppHeader.module.css'

/** Bandeau de session : compte connecté et déconnexion. */
export function AppHeader(): ReactElement | null {
  const userId = useLoggedUserId()
  const user = useCurrentUser()
  const router = useRouter()
  const queryClient = useQueryClient()
  const loggingOut = useRef(false)

  // Filet de sécurité : le middleware redirige au chargement de la page, mais la session peut
  // disparaître ensuite (retour arrière après déconnexion, cookie supprimé). Sans session, les
  // requêtes ne partent jamais : on renvoie vers la connexion plutôt qu'un chargement infini.
  // Le cookie est relu ici : pendant l'hydratation, `userId` vaut encore null.
  useEffect(() => {
    if (!loggingOut.current && getLoggedUserId() === null) {
      void router.replace(`${LOGIN_PATH}?next=${encodeURIComponent(router.asPath)}`)
    }
  }, [userId, router])

  if (userId === null) return null

  function handleLogOut() {
    loggingOut.current = true
    logOut()
    // Rien de ce compte ne doit rester en mémoire après la déconnexion.
    queryClient.clear()
    void router.replace(LOGIN_PATH)
  }

  // Pseudo affiché une fois connu ; l'id si le serveur ne répond pas.
  const name = user.data?.nickname ?? (user.isError ? `compte n° ${userId}` : null)

  return (
    <header className={styles.header}>
      {name !== null && (
        <p className={styles.user}>
          Connecté en tant que <strong>{name}</strong>
        </p>
      )}
      <button type="button" className={styles.logOut} onClick={handleLogOut}>
        Se déconnecter
      </button>
    </header>
  )
}
