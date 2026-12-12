import { getApiBaseUrl } from './config'

/**
 * Flux temps réel de l'API (SSE) : signal « la conversation N a changé ».
 * L'état de connexion est partagé : useMessages ralentit son interrogation tant que le flux est ouvert.
 */
export interface ConversationChanged {
  conversationId: number
}

let connected = false
const listeners = new Set<() => void>()

export function isRealtimeConnected(): boolean {
  return connected
}

export function subscribeToRealtime(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setConnected(value: boolean) {
  if (value === connected) return
  connected = value
  listeners.forEach((listener) => listener())
}

function parse(data: unknown): ConversationChanged | null {
  try {
    const parsed: unknown = JSON.parse(String(data))
    const id = (parsed as { conversationId?: unknown } | null)?.conversationId
    return typeof id === 'number' && Number.isInteger(id) && id > 0 ? { conversationId: id } : null
  } catch {
    return null
  }
}

/** Ouvre le flux ; EventSource se reconnecte seul après une coupure. Renvoie la fonction de fermeture. */
export function openRealtimeStream(userId: number, onChange: (event: ConversationChanged) => void): () => void {
  // Navigateur sans EventSource : l'interrogation régulière (5 s) suffit, rien ne casse.
  if (typeof EventSource === 'undefined') return () => undefined
  const source = new EventSource(`${getApiBaseUrl()}/events?userId=${userId}`)
  source.onopen = () => setConnected(true)
  source.onerror = () => setConnected(false)
  source.onmessage = (event) => {
    const change = parse(event.data)
    if (change) onChange(change)
  }
  return () => {
    source.close()
    setConnected(false)
  }
}
