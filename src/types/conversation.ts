export interface Conversation {
  id: number
  recipientId: number
  recipientNickname: string
  senderId: number
  senderNickname: string,
  /** null si la conversation ne contient aucun message (calculé par l'API, voir src/server/middleware). */
  lastMessageTimestamp: number | null,
}