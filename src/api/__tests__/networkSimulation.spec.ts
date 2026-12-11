import { request } from '../client'
import { ApiError } from '../errors'
import { getNetworkSimulation, setNetworkSimulation, SLOW_DELAY_MS, subscribeToNetworkSimulation } from '../networkSimulation'

// Bonus 2 : panne simulée depuis l'interface, appliquée par request() (le seul point d'appel HTTP).
const mockFetch = jest.fn()

beforeEach(() => {
  mockFetch.mockReset()
  mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => [{ id: 1 }] })
  global.fetch = mockFetch as unknown as typeof fetch
})

afterEach(() => {
  setNetworkSimulation('normal')
  jest.useRealTimers()
})

describe('panne simulée', () => {
  it('est désactivée au départ (rien de gardé après un rechargement de la page)', () => {
    expect(getNetworkSimulation()).toBe('normal')
  })

  it('serveur injoignable : erreur réseau, sans appel au serveur', async () => {
    setNetworkSimulation('unreachable')

    const error = (await request('/users').catch((e) => e)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.kind).toBe('network')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('erreur 500 : erreur HTTP du serveur, sans appel au serveur', async () => {
    setNetworkSimulation('server-error')

    const error = (await request('/users').catch((e) => e)) as ApiError
    expect(error.kind).toBe('http')
    expect(error.status).toBe(500)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('serveur lent : la requête part, mais après le délai', async () => {
    jest.useFakeTimers()
    setNetworkSimulation('slow')

    const pending = request('/users')
    await jest.advanceTimersByTimeAsync(SLOW_DELAY_MS - 1)
    expect(mockFetch).not.toHaveBeenCalled()

    await jest.advanceTimersByTimeAsync(1)
    await expect(pending).resolves.toEqual([{ id: 1 }])
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('normal : la requête part directement', async () => {
    await expect(request('/users')).resolves.toEqual([{ id: 1 }])
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it("prévient l'interface quand le mode change", () => {
    const listener = jest.fn()
    const unsubscribe = subscribeToNetworkSimulation(listener)

    setNetworkSimulation('slow')
    unsubscribe()
    setNetworkSimulation('normal')

    expect(listener).toHaveBeenCalledTimes(1)
  })
})
