import type { ReactElement } from 'react'
import Head from 'next/head'
import { ErrorScreen } from '../components/ErrorScreen/ErrorScreen'

/** Remplace la page 500 par défaut de Next.js (en anglais, sans lien de retour). */
export default function ServerErrorPage(): ReactElement {
  return (
    <>
      <Head>
        <title>Erreur du serveur - leboncoin</title>
        <meta name="description" content="Le serveur de la messagerie a rencontré un problème." />
      </Head>
      <ErrorScreen title="Erreur du serveur">
        Le serveur a rencontré un problème. Réessayez dans quelques instants.
      </ErrorScreen>
    </>
  )
}
