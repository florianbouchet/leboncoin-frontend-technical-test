import type { ReactElement } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { ApiError } from '../../api/errors'
import { useConversations } from '../../hooks/useConversations'
import { useFailedMessages } from '../../hooks/useFailedMessages'
import { useMessages } from '../../hooks/useMessages'
import { formatLastMessageDate } from '../../utils/formatLastMessageDate'
import { ConversationHeaderSkeleton, LoadingStatus, MessagesSkeleton } from '../Skeleton/Skeleton'
import { MessageComposer } from './MessageComposer'
import { MessageList } from './MessageList'
import styles from './Conversation.module.css'

interface ConversationViewProps {
  /** null si l'id de l'URL n'est pas un nombre. */
  conversationId: number | null
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue.'
}

export function ConversationView({ conversationId }: ConversationViewProps): ReactElement {
  // Pas de route fiable pour UNE conversation (/conversation/:id renvoie toujours []) :
  // on la retrouve dans la liste, déjà en cache si l'on vient de la page d'accueil.
  const conversations = useConversations()
  const conversation = conversations.data?.find(({ id }) => id === conversationId)

  // Les messages ne sont demandés qu'une fois la conversation reconnue comme mienne.
  const messages = useMessages(conversationId ?? 0, { enabled: conversation !== undefined })
  const { failed, retry, discard } = useFailedMessages(conversationId ?? 0)

  if (conversationId !== null && conversations.isPending) {
    return (
      <LoadingStatus label="Chargement de la conversation…">
        <ConversationHeaderSkeleton />
        <MessagesSkeleton />
      </LoadingStatus>
    )
  }

  // Erreur bloquante seulement si rien n'a jamais été chargé : un rechargement en échec
  // (serveur tombé après coup) ne doit pas effacer une conversation déjà affichée.
  if (conversationId !== null && conversations.isError && !conversations.data) {
    return (
      <div role="alert" className={styles.state}>
        <p>Impossible de charger la conversation. {errorMessage(conversations.error)}</p>
        <button
          type="button"
          className={styles.retry}
          onClick={() => conversations.refetch()}
          disabled={conversations.isFetching}
        >
          {conversations.isFetching ? 'Nouvel essai…' : 'Réessayer'}
        </button>
      </div>
    )
  }

  if (!conversation) {
    return (
      <div className={styles.state}>
        <p>Conversation introuvable.</p>
        <Link href="/" className={styles.backLink}>
          Retour aux conversations
        </Link>
      </div>
    )
  }

  // Les messages chargés font foi : la liste peut annoncer un « dernier message » qui n'existe pas
  // (données de départ : conversation 3 datée, mais vide). Tant qu'ils chargent, la date de la liste.
  const lastMessageAt = messages.data ? (messages.data.at(-1)?.sentAt ?? null) : conversation.lastMessageAt
  const { nickname } = conversation.otherUser

  return (
    <>
      <Head>
        <title>{`${nickname} - Messages - leboncoin`}</title>
      </Head>

      <header className={styles.header}>
        <Link href="/" className={styles.back} aria-label="Retour aux conversations">
          <span aria-hidden="true">←</span>
        </Link>
        <h1 className={styles.title}>{`${nickname} - Vous`}</h1>
        {lastMessageAt && (
          <time className={styles.lastMessage} dateTime={lastMessageAt.toISOString()}>
            {`Dernier message ${formatLastMessageDate(lastMessageAt)}`}
          </time>
        )}
      </header>

      <div className={styles.body}>
        {/* Les messages déjà chargés restent affichés même si un rechargement échoue. */}
        {messages.isError && messages.data && (
          <p role="status" className={styles.offline}>
            Connexion au serveur perdue. Nouvel essai automatique…
          </p>
        )}
        {messages.isPending ? (
          <LoadingStatus label="Chargement des messages…">
            <MessagesSkeleton />
          </LoadingStatus>
        ) : messages.isError && !messages.data ? (
          <div role="alert" className={styles.state}>
            <p>Impossible de charger les messages. {errorMessage(messages.error)}</p>
            <button
              type="button"
              className={styles.retry}
              onClick={() => messages.refetch()}
              disabled={messages.isFetching}
            >
              {messages.isFetching ? 'Nouvel essai…' : 'Réessayer'}
            </button>
          </div>
        ) : messages.data.length === 0 && failed.length === 0 ? (
          <p className={styles.state}>Aucun message pour le moment.</p>
        ) : (
          <MessageList
            messages={messages.data}
            otherNickname={nickname}
            failedMessages={failed}
            onRetry={retry}
            onDiscard={discard}
          />
        )}
      </div>

      <MessageComposer conversationId={conversation.id} />
    </>
  )
}
