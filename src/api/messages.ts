import type { Message } from '../types/message'
import { request } from './client'
import { ApiError } from './errors'
import { sortMessages, toApiTimestamp, toChatMessage, type ChatMessage } from './mappers'

export const MAX_MESSAGE_LENGTH = 1000

export async function getMessages(
  conversationId: number,
  userId: number,
  signal?: AbortSignal,
): Promise<ChatMessage[]> {
  const raw = await request<Message[]>(`/messages/${conversationId}`, { signal })
  return sortMessages(raw.map((message) => toChatMessage(message, userId)))
}

/** Renvoie le texte nettoyé, ou lève une ApiError de validation. */
export function validateMessageBody(body: string): string {
  const trimmed = body.trim()
  if (!trimmed) throw new ApiError('validation', 'Le message est vide.')
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new ApiError('validation', `Le message dépasse ${MAX_MESSAGE_LENGTH} caractères.`)
  }
  return trimmed
}

export interface SendMessageInput {
  conversationId: number
  authorId: number
  body: string
}

export async function sendMessage({ conversationId, authorId, body }: SendMessageInput): Promise<ChatMessage> {
  const created = await request<Message>(`/messages/${conversationId}`, {
    method: 'POST',
    // L'API attend l'auteur et l'horodatage du client (en secondes).
    body: { conversationId, authorId, body: validateMessageBody(body), timestamp: toApiTimestamp(new Date()) },
  })
  return toChatMessage(created, authorId)
}
