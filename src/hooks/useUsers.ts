import { useQuery } from '@tanstack/react-query'
import { getUsers } from '../api/users'
import { queryKeys } from './queryKeys'

/** Tous les comptes (sans leur jeton), pour choisir un interlocuteur. */
export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users(),
    queryFn: ({ signal }) => getUsers(signal),
  })
}
