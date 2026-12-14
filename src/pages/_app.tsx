import type { AppProps } from 'next/app'
import { useEffect, useState } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { HydrationBoundary, QueryClientProvider } from '@tanstack/react-query'
import { AppHeader } from '../components/AppHeader/AppHeader'
import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary'
import { RealtimeUpdates } from '../components/RealtimeUpdates/RealtimeUpdates'
import { InitialUserIdContext } from '../hooks/useLoggedUserId'
import { makeQueryClient } from '../lib/queryClient'
import { CONTENT_ID, focusPageTitle } from '../utils/focusPageTitle'
import { LOGIN_PATH } from '../utils/session'
import '../styles/globals.css'

// L'export `loggedUserId` d'origine (calculé une seule fois au chargement du module) est retiré :
// le compte connecté change désormais avec la session (voir utils/session.ts et useLoggedUserId).

export default function App({ Component, pageProps }: AppProps) {
  // Un client par session navigateur : créé au niveau du module, il serait partagé
  // entre toutes les requêtes côté serveur (fuite de données d'un utilisateur à l'autre).
  const [queryClient] = useState(makeQueryClient)
  const router = useRouter()

  // Navigation dans l'appli : focus sur le titre de la nouvelle page (pas au premier chargement,
  // pour que Tab commence par le lien d'évitement).
  useEffect(() => {
    router.events.on('routeChangeComplete', focusPageTitle)
    return () => router.events.off('routeChangeComplete', focusPageTitle)
  }, [router.events])

  return (
    <QueryClientProvider client={queryClient}>
      {/* Données et compte préchargés par getServerSideProps (pages liste et conversation). */}
      <InitialUserIdContext.Provider value={pageProps.initialUserId ?? null}>
      <HydrationBoundary state={pageProps.dehydratedState}>
        <Head>
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        </Head>
        {/* Invisible jusqu'au premier Tab : permet de sauter l'en-tête (WCAG 2.4.1). */}
        <a href={`#${CONTENT_ID}`} className="skip-link">
          Aller au contenu
        </a>
        {router.pathname !== LOGIN_PATH && <AppHeader />}
        <RealtimeUpdates />
        <div id={CONTENT_ID} tabIndex={-1} className="content">
          <ErrorBoundary resetKey={router.asPath}>
            <Component {...pageProps} />
          </ErrorBoundary>
        </div>
        {/* Pas sur la conversation : elle occupe tout l'écran, saisie collée en bas. */}
        {router.pathname !== '/conversations/[id]' && (
          <footer className="site-footer">
            Démo personnelle réalisée dans le cadre d&apos;un test technique, non affiliée à leboncoin.
          </footer>
        )}
      </HydrationBoundary>
      </InitialUserIdContext.Provider>
    </QueryClientProvider>
  )
}
