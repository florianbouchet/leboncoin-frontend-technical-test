import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ChatMessage } from '../api/mappers'
import { sendMessage, validateMessageBody } from '../api/messages'
import { useLoggedUserId } from './useLoggedUserId'
import { mutationKeys, queryKeys } from './queryKeys'

let temporaryId = -1

export function useSendMessage(conversationId: number) {
  // Toujours défini ici : le middleware n'ouvre la conversation qu'à un compte connecté.
  const authorId = useLoggedUserId() ?? 0
  const queryClient = useQueryClient()
  const messagesKey = queryKeys.messages(conversationId)
  const mutationKey = mutationKeys.sendMessage(conversationId)

  return useMutation({
    mutationKey,
    // Un envoi échoué reste en mémoire jusqu'à « Réessayer » ou « Supprimer » (bulle « Non envoyé »).
    gcTime: Infinity,
    mutationFn: (body: string) => sendMessage({ conversationId, authorId, body }),

    onMutate: async (body) => {
      // 1. Annuler les requêtes en cours : leur réponse (sans ce message) écraserait l'affichage.
      await queryClient.cancelQueries({ queryKey: messagesKey })
      // 2. Garder l'état précédent pour le retour arrière.
      const previous = queryClient.getQueryData<ChatMessage[]>(messagesKey)
      // 3. Afficher le message tout de suite, marqué « en cours ».
      const optimistic: ChatMessage = {
        id: temporaryId--,
        conversationId,
        authorId,
        body: validateMessageBody(body),
        sentAt: new Date(),
        isMine: true,
        pending: true,
      }
      queryClient.setQueryData<ChatMessage[]>(messagesKey, (old = []) => [...old, optimistic])
      return { previous }
    },

    // Échec : on retire le message optimiste du cache. La bulle « Non envoyé » est affichée à partir de
    // l'envoi échoué lui-même (texte dans `variables`, voir useFailedMessages), qui survit aux rechargements.
    onError: (_error, _body, context) => {
      queryClient.setQueryData(messagesKey, context?.previous)
    },

    // Resynchroniser, seulement après le DERNIER envoi en cours
    // (sinon le rechargement du premier effacerait l'affichage optimiste du second).
    // Sans `return` : l'envoi se termine tout de suite. Renvoyer la promesse ferait attendre
    // le rechargement (et ses nouvelles tentatives) avant d'annoncer un échec d'envoi.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) === 1) {
        void queryClient.invalidateQueries({ queryKey: messagesKey })
      }
      // La liste aussi : l'API recalcule la date du dernier message, la conversation remonte en tête.
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(authorId) })
    },
  })
}
