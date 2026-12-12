import { useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getMessages } from '../api/messages'
import { isRealtimeConnected, subscribeToRealtime } from '../api/realtime'
import { useLoggedUserId } from './useLoggedUserId'
import { mutationKeys, queryKeys } from './queryKeys'

/** Interrogation régulière sans flux temps réel (coupé, ou panne). */
export const POLL_INTERVAL_MS = 5_000
/** Flux temps réel ouvert : simple filet de secours, pour rattraper un signal perdu. */
export const REALTIME_POLL_INTERVAL_MS = 30_000

interface UseMessagesOptions {
  /** false tant qu'on ne sait pas si la conversation est bien la mienne : aucune requête n'est envoyée. */
  enabled?: boolean
}

export function useMessages(conversationId: number, { enabled = true }: UseMessagesOptions = {}) {
  const userId = useLoggedUserId()
  const queryClient = useQueryClient()
  const realtime = useSyncExternalStore(subscribeToRealtime, isRealtimeConnected, () => false)

  return useQuery({
    queryKey: queryKeys.messages(conversationId),
    queryFn: ({ signal }) => getMessages(conversationId, userId ?? 0, signal),
    enabled: enabled && userId !== null,
    // Interrogation régulière, en pause pendant un envoi : sa réponse écraserait l'affichage optimiste.
    refetchInterval: () =>
      queryClient.isMutating({ mutationKey: mutationKeys.sendMessage(conversationId) }) > 0
        ? false
        : realtime
          ? REALTIME_POLL_INTERVAL_MS
          : POLL_INTERVAL_MS,
  })
}
