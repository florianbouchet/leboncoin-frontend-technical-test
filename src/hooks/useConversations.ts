import { useQuery } from '@tanstack/react-query'
import { getConversations } from '../api/conversations'
import { queryKeys } from './queryKeys'
import { useLoggedUserId } from './useLoggedUserId'

export function useConversations() {
  const userId = useLoggedUserId()
  return useQuery({
    queryKey: queryKeys.conversations(userId ?? 0),
    queryFn: ({ signal }) => getConversations(userId ?? 0, signal),
    // Personne de connecté (ou rendu serveur) : aucune requête.
    enabled: userId !== null,
  })
}
