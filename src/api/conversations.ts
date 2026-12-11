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
