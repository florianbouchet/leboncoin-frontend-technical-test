import type { ReactElement, ReactNode } from 'react'
import styles from './Skeleton.module.css'

/**
 * Chargement : la forme de la page s'affiche tout de suite (pas de décalage à l'arrivée des données).
 * Le squelette est décoratif (aria-hidden) ; le texte, invisible à l'écran, est annoncé aux lecteurs d'écran.
 */
export function LoadingStatus({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div role="status" className={styles.status}>
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true" className={styles.status}>
        {children}
      </div>
    </div>
  )
}

/** Cartes de la liste des conversations et des comptes : avatar rond + deux lignes. */
export function CardListSkeleton({ count = 3 }: { count?: number }): ReactElement {
  return (
    <div className={styles.cards}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.card}>
          <span className={`${styles.block} ${styles.avatar}`} />
          <span className={styles.lines}>
            <span className={`${styles.block} ${styles.name}`} style={{ width: `${45 - index * 8}%` }} />
            <span className={`${styles.block} ${styles.date}`} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Bulles de messages alternées, comme une conversation. */
export function MessagesSkeleton(): ReactElement {
  const bubbles: Array<{ mine: boolean; width: string }> = [
    { mine: false, width: '55%' },
    { mine: true, width: '45%' },
    { mine: true, width: '65%' },
    { mine: false, width: '40%' },
  ]
  return (
    <div className={styles.messages}>
      <span className={`${styles.block} ${styles.day}`} />
      {bubbles.map(({ mine, width }, index) => (
        <span
          key={index}
          className={`${styles.block} ${styles.bubble} ${mine ? styles.mine : ''}`}
          style={{ width }}
        />
      ))}
    </div>
  )
}

/** Bandeau d'en-tête de conversation : nom et date du dernier message. */
export function ConversationHeaderSkeleton(): ReactElement {
  return (
    <div className={styles.header}>
      <span className={`${styles.block} ${styles.headerTitle}`} />
      <span className={`${styles.block} ${styles.headerDate}`} />
    </div>
  )
}
