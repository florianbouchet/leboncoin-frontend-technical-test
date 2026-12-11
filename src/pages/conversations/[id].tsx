import type { ReactElement } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { ConversationView } from '../../components/Conversation/ConversationView'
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
      </Head>

      <main className={styles.main}>
        {/* Page statique : l'id de l'URL n'est connu qu'une fois le routeur prêt, côté navigateur. */}
        {router.isReady ? (
          <ConversationView conversationId={parseConversationId(router.query.id)} />
        ) : (
          <p role="status" className={styles.loading}>
            Chargement de la conversation…
          </p>
        )}
      </main>
    </>
  )
}
