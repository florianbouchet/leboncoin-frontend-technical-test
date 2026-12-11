import type { ReactElement } from 'react'
import Head from 'next/head'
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
        <h1 className={styles.title}>Messages</h1>
        <ConversationList />
      </main>
    </>
  )
}
