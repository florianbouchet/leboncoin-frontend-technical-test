import { useEffect, useRef, useState, type ReactElement } from 'react'
import styles from './ConnectionBanner.module.css'

export const RECOVERED_MESSAGE_MS = 3_000

interface ConnectionBannerProps {
  /** Un rechargement en arrière-plan a échoué alors que des données sont affichées (échec silencieux). */
  failing: boolean
  onRetry: () => void
}

/**
 * Signale qu'un rechargement a échoué : les données affichées sont gardées, mais peuvent être périmées.
 * Au retour de la connexion, « Connexion rétablie » s'affiche brièvement. Zone aria-live polie :
 * les lecteurs d'écran l'annoncent sans couper la lecture en cours.
 */
export function ConnectionBanner({ failing, onRetry }: ConnectionBannerProps): ReactElement {
  const [recovered, setRecovered] = useState(false)
  const wasFailing = useRef(failing)

  useEffect(() => {
    const justRecovered = wasFailing.current && !failing
    wasFailing.current = failing
    if (!justRecovered) {
      if (failing) setRecovered(false)
      return
    }
    setRecovered(true)
    const timer = setTimeout(() => setRecovered(false), RECOVERED_MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [failing])

  return (
    <div aria-live="polite">
      {failing ? (
        <p className={`${styles.banner} ${styles.lost}`}>
          <span>Connexion au serveur perdue : les informations affichées peuvent ne pas être à jour.</span>
          <button type="button" className={styles.retry} onClick={onRetry}>
            Réessayer
          </button>
        </p>
      ) : (
        recovered && <p className={`${styles.banner} ${styles.recovered}`}>Connexion rétablie.</p>
      )}
    </div>
  )
}
