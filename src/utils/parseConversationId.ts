/** « 12 » → 12 ; « abc », « 1.5 », « -3 » ou absent → null (conversation introuvable). */
export function parseConversationId(raw: string | string[] | undefined): number | null {
  return typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : null
}
