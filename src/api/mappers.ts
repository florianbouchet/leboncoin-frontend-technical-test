import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import type { User } from '../types/user'

/** Ce que voit l'interface : des données propres, jamais le format brut de l'API. */
export interface ConversationSummary {
  id: number
  /** L'autre participant : l'utilisateur connecté peut être expéditeur OU destinataire. */
  otherUser: { id: number; nickname: string }
  lastMessageAt: Date | null
}

export interface ChatMessage {
  id: number
  conversationId: number
  authorId: number
  body: string
  sentAt: Date | null
  isMine: boolean
  /** Message affiché avant la confirmation du serveur (mise à jour optimiste). */
  pending?: boolean
}

export type PublicUser = Omit<User, 'token'>

/** Les timestamps de l'API sont en SECONDES. */
export function fromApiTimestamp(seconds: unknown): Date | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return null
  return new Date(seconds * 1000)
}

export function toApiTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

export function toConversationSummary(raw: Conversation, loggedUserId: number): ConversationSummary {
  const iAmSender = raw.senderId === loggedUserId
  return {
    id: raw.id,
    otherUser: iAmSender
      ? { id: raw.recipientId, nickname: raw.recipientNickname }
      : { id: raw.senderId, nickname: raw.senderNickname },
    lastMessageAt: fromApiTimestamp(raw.lastMessageTimestamp),
  }
}

export function toChatMessage(raw: Message, loggedUserId: number): ChatMessage {
  return {
    id: raw.id,
    conversationId: raw.conversationId,
    authorId: raw.authorId,
    body: raw.body,
    sentAt: fromApiTimestamp(raw.timestamp),
    isMine: raw.authorId === loggedUserId,
  }
}

export function toPublicUser({ token: _token, ...user }: User): PublicUser {
  return user
}

/** Du plus ancien au plus récent ; les messages sans date restent à la fin. */
export function sortMessages(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort(
    (a, b) => (a.sentAt?.getTime() ?? Infinity) - (b.sentAt?.getTime() ?? Infinity),
  )
}

/** Du plus récent au plus ancien. */
export function sortConversations(conversations: ConversationSummary[]): ConversationSummary[] {
  return [...conversations].sort(
    (a, b) => (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0),
  )
}
