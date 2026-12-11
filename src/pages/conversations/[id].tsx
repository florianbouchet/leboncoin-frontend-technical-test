import type { ReactElement } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { ConversationView } from '../../components/Conversation/ConversationView'
import { ConversationHeaderSkeleton, LoadingStatus, MessagesSkeleton } from '../../components/Skeleton/Skeleton'
import styles from '../../styles/ConversationPage.module.css'

/** « 12 » → 12 ; « abc », « 1.5 », « -3 » ou absent → null (conversation introuvable). */
function parseConversationId(raw: string | string[] | undefined): number | null {
  return typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : null
}

export default function ConversationPage(): ReactElement {
  const router = useRouter()

  return (
    <>
      <Head>
        <title>Conversation - leboncoin</title>
        <meta name="description" content="Une conversation : messages échangés et réponse." />
      </Head>

      <main className={styles.main}>
        {/* Page statique : l'id de l'URL n'est connu qu'une fois le routeur prêt, côté navigateur. */}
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
