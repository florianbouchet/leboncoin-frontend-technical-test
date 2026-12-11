import type { ReactElement } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { ConversationList } from '../components/ConversationList/ConversationList'
import styles from '../styles/Home.module.css'

export default function Home(): ReactElement {
  return (
    <>
      <Head>
        <title>Messages - leboncoin</title>
        <meta name="description" content="Vos conversations" />
      </Head>

      <main className={styles.main}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Messages</h1>
          <Link href="/conversations/nouvelle" className={styles.newConversation}>
            Nouvelle conversation
          </Link>
        </div>
        <ConversationList />
      </main>
    </>
  )
}
