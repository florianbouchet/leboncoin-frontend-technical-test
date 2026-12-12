import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/errors'
import { deserializeDates, serializeDates } from './serializeDates'

const MAX_RETRIES = 2

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Fraîche 10 s : pas de rechargement en rafale au changement de conversation.
        staleTime: 10_000,
        // On ne réessaie que ce qui a une chance de passer (réseau, 5xx), jamais un 404.
        retry: (failureCount, error) =>
          failureCount < MAX_RETRIES && error instanceof ApiError && error.isRetryable,
      },
      mutations: {
        // Jamais de nouvelle tentative automatique : risque de message envoyé deux fois.
        retry: false,
      },
      // Données reçues du rendu serveur : dates reconstruites (voir serializeDates).
      dehydrate: { serializeData: serializeDates },
      hydrate: { deserializeData: deserializeDates },
    },
  })
}
