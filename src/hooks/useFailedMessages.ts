import { useMutationState, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/errors'
import { mutationKeys } from './queryKeys'
import { useSendMessage } from './useSendMessage'

export interface FailedMessage {
  /** Identifiant de l'envoi échoué (TanStack Query), pas un id de message : il n'a jamais été créé. */
  id: number
  body: string
  reason: string
}

/**
 * Messages dont l'envoi a échoué (bonus 2) : lus dans les envois en erreur gardés par TanStack Query,
 * pas dans le cache des messages, que l'interrogation régulière recharge toutes les 5 s.
 */
export function useFailedMessages(conversationId: number) {
  const queryClient = useQueryClient()
  const { mutate } = useSendMessage(conversationId)

  const failed = useMutationState<FailedMessage>({
    filters: { mutationKey: mutationKeys.sendMessage(conversationId), status: 'error' },
    select: (mutation) => ({
      id: mutation.mutationId,
      body: String(mutation.state.variables ?? ''),
      reason:
        mutation.state.error instanceof ApiError ? mutation.state.error.message : 'Une erreur inattendue est survenue.',
    }),
  })

  function forget(id: number) {
    const mutationCache = queryClient.getMutationCache()
    const mutation = mutationCache.getAll().find((candidate) => candidate.mutationId === id)
    if (mutation) mutationCache.remove(mutation)
  }

  return {
    failed,
    /** Renvoie le même texte : l'envoi échoué disparaît, un nouvel envoi (optimiste) part. */
    retry: (message: FailedMessage) => {
      forget(message.id)
      mutate(message.body)
    },
    /** Abandonne le message : rien n'est envoyé. */
    discard: (message: FailedMessage) => forget(message.id),
  }
}
