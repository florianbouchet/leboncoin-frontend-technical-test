import type { ReactElement } from 'react'
import { ApiError } from '../../api/errors'
import { useConversations } from '../../hooks/useConversations'
import { ConnectionBanner } from '../ConnectionBanner/ConnectionBanner'
import { CardListSkeleton, LoadingStatus } from '../Skeleton/Skeleton'
import { ConversationItem } from './ConversationItem'
import styles from './ConversationList.module.css'

export function ConversationList(): ReactElement {
  const { data, isPending, isError, error, refetch, isFetching } = useConversations()

  if (isPending) {
    return (
      <LoadingStatus label="Chargement des conversations…">
        <CardListSkeleton />
      </LoadingStatus>
    )
  }

  // Erreur bloquante seulement si rien n'a jamais été chargé : la liste déjà affichée
  // reste visible si un rechargement échoue.
  if (isError && !data) {
    return (
      <div role="alert" className={styles.state}>
        <p>
          Impossible de charger vos conversations.{' '}
          {error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue.'}
        </p>
        <button type="button" className={styles.retry} onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Nouvel essai…' : 'Réessayer'}
        </button>
      </div>
    )
  }

  // Données affichées, mais le dernier rechargement a échoué : on le signale.
  const banner = <ConnectionBanner failing={isError} onRetry={() => refetch()} />

  if (data.length === 0) {
    return (
      <>
        {banner}
        <p className={styles.state}>Aucune conversation pour le moment.</p>
      </>
    )
  }

  return (
    <>
      {banner}
      <ul className={styles.list}>
      {data.map((conversation) => (
        <li key={conversation.id}>
          <ConversationItem conversation={conversation} />
        </li>
      ))}
      </ul>
    </>
  )
}
