import type { AppProps } from 'next/app'
import { useState } from 'react'
import { useRouter } from 'next/router'
import { HydrationBoundary, QueryClientProvider } from '@tanstack/react-query'
import { AppHeader } from '../components/AppHeader/AppHeader'
import { makeQueryClient } from '../lib/queryClient'
import { LOGIN_PATH } from '../utils/session'
import '../styles/globals.css'

// L'export `loggedUserId` d'origine (calculé une seule fois au chargement du module) est retiré :
// le compte connecté change désormais avec la session (voir utils/session.ts et useLoggedUserId).

export default function App({ Component, pageProps }: AppProps) {
  // Un client par session navigateur : créé au niveau du module, il serait partagé
  // entre toutes les requêtes côté serveur (fuite de données d'un utilisateur à l'autre).
  const [queryClient] = useState(makeQueryClient)
  const router = useRouter()

  return (
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={pageProps.dehydratedState}>
        {router.pathname !== LOGIN_PATH && <AppHeader />}
        <Component {...pageProps} />
      </HydrationBoundary>
    </QueryClientProvider>
  )
}
