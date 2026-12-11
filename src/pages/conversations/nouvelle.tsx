import { useRef, useState, type ReactElement } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ApiError } from '../../api/errors'
import type { PublicUser } from '../../api/mappers'
import { Avatar } from '../../components/Avatar/Avatar'
import { ConnectionBanner } from '../../components/ConnectionBanner/ConnectionBanner'
import { CardListSkeleton, LoadingStatus } from '../../components/Skeleton/Skeleton'
import { useConversations } from '../../hooks/useConversations'
import { useCreateConversation } from '../../hooks/useCreateConversation'
import { useLoggedUserId } from '../../hooks/useLoggedUserId'
import { useUsers } from '../../hooks/useUsers'
import listStyles from '../../components/ConversationList/ConversationList.module.css'
import styles from '../../styles/NewConversationPage.module.css'

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue.'
}

export default function NewConversationPage(): ReactElement {
  const router = useRouter()
  const userId = useLoggedUserId()
  const users = useUsers()
  const conversations = useConversations()
  const createConversation = useCreateConversation()
  const [error, setError] = useState<string | null>(null)
  // Garde synchrone contre le double clic : l'état « en cours » de la mutation arrive un rendu trop tard.
  const creating = useRef(false)

  // Interlocuteur → conversation existante. Si la liste n'a pas pu être chargée, l'API évite quand même
  // les doublons (elle renvoie la conversation existante).
  const existingByUser = new Map(
    (conversations.data ?? []).map((conversation) => [conversation.otherUser.id, conversation.id]),
  )
  const candidates = (users.data ?? []).filter((user) => user.id !== userId)

  async function handleCreate(user: PublicUser) {
    if (creating.current) return
    creating.current = true
    setError(null)
    try {
      const conversation = await createConversation.mutateAsync(user.id)
      await router.push(`/conversations/${conversation.id}`)
    } catch (caught) {
      setError(`Impossible de démarrer la conversation avec ${user.nickname}. ${errorMessage(caught)}`)
    } finally {
      creating.current = false
    }
  }

  return (
    <>
      <Head>
        <title>Nouvelle conversation - leboncoin</title>
        <meta name="description" content="Démarrer une nouvelle conversation avec un autre compte." />
      </Head>

      <main className={styles.main}>
        <div className={styles.heading}>
          <Link href="/" className={styles.back} aria-label="Retour aux conversations">
            <span aria-hidden="true">←</span>
          </Link>
          <h1 className={styles.title}>Nouvelle conversation</h1>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <ConnectionBanner failing={users.isError && users.data !== undefined} onRetry={() => users.refetch()} />

        {users.isPending ? (
          <LoadingStatus label="Chargement des comptes…">
            <CardListSkeleton />
          </LoadingStatus>
        ) : users.isError && !users.data ? (
          <div role="alert" className={listStyles.state}>
            <p>Impossible de charger les comptes. {errorMessage(users.error)}</p>
            <button type="button" className={listStyles.retry} onClick={() => users.refetch()} disabled={users.isFetching}>
              {users.isFetching ? 'Nouvel essai…' : 'Réessayer'}
            </button>
          </div>
        ) : candidates.length === 0 ? (
          <p className={listStyles.state}>Aucun autre compte pour le moment.</p>
        ) : (
          <ul className={listStyles.list}>
            {candidates.map((user) => {
              const existingId = existingByUser.get(user.id)
              const content = (
                <>
                  <Avatar userId={user.id} name={user.nickname} />
                  <span className={listStyles.text}>
                    <span className={listStyles.name}>{user.nickname}</span>
                    {existingId !== undefined && <span className={listStyles.date}>Conversation existante</span>}
                  </span>
                </>
              )

              return (
                <li key={user.id}>
                  {existingId !== undefined ? (
                    // Déjà une conversation : on l'ouvre, rien à créer.
                    <Link href={`/conversations/${existingId}`} className={listStyles.card}>
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={`${listStyles.card} ${styles.cardButton}`}
                      onClick={() => void handleCreate(user)}
                      disabled={createConversation.isPending}
                    >
                      {content}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </>
  )
}
