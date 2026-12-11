import { useQuery } from '@tanstack/react-query'
import { getConversations } from '../api/conversations'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { queryKeys } from './queryKeys'

export function useConversations() {
  const userId = getLoggedUserId()
  return useQuery({
    queryKey: queryKeys.conversations(userId),
    queryFn: ({ signal }) => getConversations(userId, signal),
  })
}
