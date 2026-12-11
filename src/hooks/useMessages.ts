import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getMessages } from '../api/messages'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { mutationKeys, queryKeys } from './queryKeys'

const POLL_INTERVAL_MS = 5_000

interface UseMessagesOptions {
  /** false tant qu'on ne sait pas si la conversation est bien la mienne : aucune requête n'est envoyée. */
  enabled?: boolean
}

export function useMessages(conversationId: number, { enabled = true }: UseMessagesOptions = {}) {
  const userId = getLoggedUserId()
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: queryKeys.messages(conversationId),
    queryFn: ({ signal }) => getMessages(conversationId, userId, signal),
    enabled,
    // Interrogation régulière, en pause pendant un envoi : sa réponse écraserait l'affichage optimiste.
    refetchInterval: () =>
      queryClient.isMutating({ mutationKey: mutationKeys.sendMessage(conversationId) }) > 0
        ? false
        : POLL_INTERVAL_MS,
  })
}
