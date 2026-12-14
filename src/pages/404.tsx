import type { ReactElement } from 'react'
import Head from 'next/head'
import { ErrorScreen } from '../components/ErrorScreen/ErrorScreen'

/** Remplace la page 404 par défaut de Next.js (en anglais, sans lien de retour). */
export default function NotFoundPage(): ReactElement {
  return (
    <>
      <Head>
        <title>Page introuvable - leboncoin</title>
        <meta name="description" content="Cette adresse ne correspond à aucune page de la messagerie." />
      </Head>
      <ErrorScreen title="Page introuvable">Cette adresse ne correspond à aucune page.</ErrorScreen>
    </>
  )
}
