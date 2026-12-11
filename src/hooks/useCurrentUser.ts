import { useQuery } from '@tanstack/react-query'
import { getUser } from '../api/users'
import { queryKeys } from './queryKeys'
import { useLoggedUserId } from './useLoggedUserId'

/** Le compte connecté (pseudo affiché dans l'en-tête). */
export function useCurrentUser() {
  const userId = useLoggedUserId()
  return useQuery({
    queryKey: queryKeys.user(userId ?? 0),
    queryFn: ({ signal }) => getUser(userId ?? 0, signal),
    enabled: userId !== null,
    // Un pseudo ne change pas pendant la session.
    staleTime: Infinity,
  })
}
