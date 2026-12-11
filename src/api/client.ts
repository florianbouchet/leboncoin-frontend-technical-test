import { getApiBaseUrl } from './config'
import { ApiError, messageForStatus } from './errors'
import { getNetworkSimulation, SLOW_DELAY_MS } from './networkSimulation'

const DEFAULT_TIMEOUT_MS = 10_000
const NETWORK_ERROR_MESSAGE = 'Impossible de joindre le serveur. Vérifiez votre connexion.'

/** Attente interrompue si la requête est annulée (changement de page, cancelQueries). */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'
  body?: unknown
  /** Signal d'annulation fourni par TanStack Query (cancelQueries, démontage). */
  signal?: AbortSignal
  timeoutMs?: number
}

/** Appel HTTP unique de l'appli : URL de base, délai maximal, erreurs transformées en ApiError. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options

  // Panne simulée depuis l'en-tête (bonus 2) : mêmes erreurs qu'une vraie panne.
  const simulation = getNetworkSimulation()
  if (simulation === 'unreachable') throw new ApiError('network', NETWORK_ERROR_MESSAGE)
  if (simulation === 'server-error') throw new ApiError('http', messageForStatus(500), 500)
  if (simulation === 'slow') await wait(SLOW_DELAY_MS, signal)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort('timeout'), timeoutMs)
  const onAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort)

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error // annulation voulue : on laisse TanStack Query la gérer
    if (controller.signal.aborted) {
      throw new ApiError('timeout', 'Le serveur met trop de temps à répondre.')
    }
    throw new ApiError('network', NETWORK_ERROR_MESSAGE)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  if (!response.ok) {
    throw new ApiError('http', messageForStatus(response.status), response.status)
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('invalid-response', 'La réponse du serveur est illisible.')
  }
}
