import { request } from '../client'
import { ApiError } from '../errors'

const mockFetch = jest.fn()

beforeEach(() => {
  mockFetch.mockReset()
  global.fetch = mockFetch as unknown as typeof fetch
})

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})

describe('request', () => {
  it('renvoie le JSON en cas de succès', async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, [{ id: 1 }]))
    await expect(request('/users')).resolves.toEqual([{ id: 1 }])
    expect(mockFetch).toHaveBeenCalledWith('http://localhost:3005/users', expect.objectContaining({ method: 'GET' }))
  })

  it('transforme une erreur HTTP en ApiError lisible', async () => {
    mockFetch.mockResolvedValue(jsonResponse(503, null))
    const error = await request('/users').catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ kind: 'http', status: 503, isRetryable: true })
  })

  it("ne réessaie pas un 404", async () => {
    mockFetch.mockResolvedValue(jsonResponse(404, null))
    const error = (await request('/users').catch((e) => e)) as ApiError
    expect(error.isRetryable).toBe(false)
  })

  it('transforme une coupure réseau en ApiError', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(request('/users')).rejects.toMatchObject({ kind: 'network' })
  })

  it('envoie le corps en JSON', async () => {
    mockFetch.mockResolvedValue(jsonResponse(201, { id: 9 }))
    await request('/messages/1', { method: 'POST', body: { body: 'Salut' } })
    expect(mockFetch.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      body: '{"body":"Salut"}',
      headers: { 'Content-Type': 'application/json' },
    })
  })
})
