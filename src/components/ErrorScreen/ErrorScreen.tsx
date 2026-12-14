import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import styles from './ErrorScreen.module.css'

type ErrorScreenProps = {
  title: string
  children: ReactNode
  /** Action en plus du retour aux conversations (par exemple « Recharger la page »). */
  action?: ReactNode
}

/** Écran commun aux pages 404 et 500 et au filet d'erreur de rendu : un titre, une explication, une sortie. */
export function ErrorScreen({ title, children, action }: ErrorScreenProps): ReactElement {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{children}</p>
      <div className={styles.actions}>
        {action}
        <Link href="/" className={styles.link}>
          Retour aux conversations
        </Link>
      </div>
    </main>
  )
}
