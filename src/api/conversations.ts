import type { Conversation } from '../types/conversation'
import { request } from './client'
import { sortConversations, toConversationSummary, type ConversationSummary } from './mappers'

export async function getConversations(
  userId: number,
  signal?: AbortSignal,
): Promise<ConversationSummary[]> {
  const raw = await request<Conversation[]>(`/conversations/${userId}`, { signal })
  return sortConversations(raw.map((conversation) => toConversationSummary(conversation, userId)))
}

/**
 * Route documentée POST /conversations/:userId. L'API vérifie le destinataire, remplit les pseudos
 * et renvoie la conversation existante (200) plutôt que de créer un doublon.
 */
export async function createConversation(userId: number, recipientId: number): Promise<ConversationSummary> {
  const raw = await request<Conversation>(`/conversations/${userId}`, { method: 'POST', body: { recipientId } })
  return toConversationSummary(raw, userId)
}
