import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorScreen } from '../ErrorScreen/ErrorScreen'
import styles from '../ErrorScreen/ErrorScreen.module.css'

type ErrorBoundaryProps = {
  children: ReactNode
  /** Adresse de la page : quand elle change, le filet se réinitialise (l'erreur d'une page ne bloque pas les autres). */
  resetKey: string
  /** Rechargement de la page, remplaçable dans les tests. */
  onReload?: () => void
}

type ErrorBoundaryState = { error: Error | null; resetKey: string }

/**
 * Filet en cas d'erreur de rendu : sans lui, Next.js affiche une page blanche
 * (« Application error: a client-side exception has occurred »). Ici, l'en-tête reste en place
 * et l'utilisateur peut recharger ou revenir aux conversations.
 * Les erreurs réseau ne passent pas par là : elles sont gérées au plus près (« Réessayer », bandeau).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error }
  }

  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: ErrorBoundaryState): Partial<ErrorBoundaryState> | null {
    // Changement de page : on repart de zéro.
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Point de branchement d'un outil de suivi des erreurs (Sentry, Datadog RUM…).
    console.error('Erreur de rendu', error, info.componentStack)
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children

    const reload = this.props.onReload ?? (() => window.location.reload())
    return (
      <ErrorScreen
        title="Une erreur inattendue est survenue"
        action={
          <button type="button" className={styles.button} onClick={reload}>
            Recharger la page
          </button>
        }
      >
        Cette page n&apos;a pas pu s&apos;afficher. Rechargez-la, ou revenez à la liste des conversations.
      </ErrorScreen>
    )
  }
}
