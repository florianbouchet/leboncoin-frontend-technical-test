import { useEffect, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getNetworkSimulation, subscribeToNetworkSimulation } from '../../api/networkSimulation'
import { openRealtimeStream } from '../../api/realtime'
import { mutationKeys, queryKeys } from '../../hooks/queryKeys'
import { useLoggedUserId } from '../../hooks/useLoggedUserId'

/**
 * Temps réel, sans rien afficher : à chaque signal de l'API, recharge la liste et la conversation
 * concernée. Monté une fois dans _app, pour toutes les pages.
 */
export function RealtimeUpdates(): null {
  const userId = useLoggedUserId()
  const queryClient = useQueryClient()
  const simulation = useSyncExternalStore(subscribeToNetworkSimulation, getNetworkSimulation, () => 'normal' as const)
  // Panne simulée (bonus 2) : le flux tombe aussi, comme lors d'une vraie panne.
  const outage = simulation === 'unreachable' || simulation === 'server-error'

  useEffect(() => {
    if (userId === null || outage) return undefined

    return openRealtimeStream(userId, ({ conversationId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(userId) })
      // Envoi en cours dans cette conversation : pas de rechargement, sa réponse effacerait l'affichage
      // immédiat (même règle que l'interrogation régulière). L'envoi rechargera lui-même à la fin.
      if (queryClient.isMutating({ mutationKey: mutationKeys.sendMessage(conversationId) }) === 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.messages(conversationId) })
      }
    })
  }, [userId, outage, queryClient])

  return null
}
