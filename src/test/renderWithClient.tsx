import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { logIn, logOut } from '../utils/session'

interface RenderOptions {
  /** Compte connecté pendant le test (cookie de session) ; null = personne. Par défaut : 1. */
  userId?: number | null
}

/**
 * Rendu avec un QueryClient neuf à chaque test : aucun cache partagé entre tests,
 * et pas de nouvelle tentative automatique (sinon un test d'erreur attendrait les retries).
 */
export function renderWithClient(ui: ReactElement, { userId = 1 }: RenderOptions = {}) {
  if (userId === null) logOut()
  else logIn(userId)

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return {
    queryClient,
    ...render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>),
  }
}
