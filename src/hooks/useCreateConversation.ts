import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createConversation } from '../api/conversations'
import { sortConversations, type ConversationSummary } from '../api/mappers'
import { queryKeys } from './queryKeys'
import { useLoggedUserId } from './useLoggedUserId'

export function useCreateConversation() {
  // Toujours défini ici : le middleware n'ouvre la page qu'à un compte connecté.
  const userId = useLoggedUserId() ?? 0
  const queryClient = useQueryClient()
  const conversationsKey = queryKeys.conversations(userId)

  return useMutation({
    mutationFn: (recipientId: number) => createConversation(userId, recipientId),
    // Pas de nouvelle tentative automatique (réglage global des mutations) : l'utilisateur réessaie.
    onSuccess: (conversation) => {
      // Visible tout de suite au retour sur la liste, sans attendre son rechargement.
      queryClient.setQueryData<ConversationSummary[]>(conversationsKey, (old) =>
        old && !old.some(({ id }) => id === conversation.id) ? sortConversations([...old, conversation]) : old,
      )
      // Puis resynchronisation avec le serveur, sans l'attendre.
      void queryClient.invalidateQueries({ queryKey: conversationsKey })
    },
  })
}
