import type { ReactElement } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { ConversationView } from '../../components/Conversation/ConversationView'
import { ConversationHeaderSkeleton, LoadingStatus, MessagesSkeleton } from '../../components/Skeleton/Skeleton'
import { getConversationPageProps } from '../../lib/serverPrefetch'
import styles from '../../styles/ConversationPage.module.css'
import { parseConversationId } from '../../utils/parseConversationId'

/** Rendu côté serveur : en-tête et messages arrivent déjà remplis. */
export const getServerSideProps = getConversationPageProps

export default function ConversationPage(): ReactElement {
  const router = useRouter()

  return (
    <>
      <Head>
        <title>Conversation - leboncoin</title>
        <meta name="description" content="Une conversation : messages échangés et réponse." />
      </Head>

      <main className={styles.main}>
        {/* Avec le rendu serveur, le routeur est prêt dès le premier rendu ; garde conservée par prudence. */}
        {router.isReady ? (
          <ConversationView conversationId={parseConversationId(router.query.id)} />
        ) : (
          <LoadingStatus label="Chargement de la conversation…">
            <ConversationHeaderSkeleton />
            <MessagesSkeleton />
          </LoadingStatus>
        )}
      </main>
    </>
  )
}
