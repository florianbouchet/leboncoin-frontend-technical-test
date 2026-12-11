import type { AppProps } from 'next/app'
import { useState } from 'react'
import { HydrationBoundary, QueryClientProvider } from '@tanstack/react-query'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { makeQueryClient } from '../lib/queryClient'
import '../styles/globals.css'

// Default way to get a logged user
export const loggedUserId = getLoggedUserId()

export default function App({ Component, pageProps }: AppProps) {
  // Un client par session navigateur : créé au niveau du module, il serait partagé
  // entre toutes les requêtes côté serveur (fuite de données d'un utilisateur à l'autre).
  const [queryClient] = useState(makeQueryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={pageProps.dehydratedState}>
        <Component {...pageProps} />
      </HydrationBoundary>
    </QueryClientProvider>
  )
}
