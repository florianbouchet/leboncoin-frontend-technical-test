/** Clés de cache centralisées : une faute de frappe ici casserait l'invalidation. */
export const queryKeys = {
  conversations: (userId: number) => ['conversations', userId] as const,
  messages: (conversationId: number) => ['messages', conversationId] as const,
  users: () => ['users'] as const,
  user: (userId: number) => ['users', userId] as const,
}

export const mutationKeys = {
  sendMessage: (conversationId: number) => ['sendMessage', conversationId] as const,
}
