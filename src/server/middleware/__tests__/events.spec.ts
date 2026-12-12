/**
 * @jest-environment node
 */
import { EventEmitter } from 'node:events'
import conversationsMiddleware from '../conversations'
import { HEARTBEAT_MS } from '../events'

// Temps réel (SSE) : GET /events?userId=… garde la connexion ouverte, et l'API y écrit un signal
// « la conversation N a changé » à chaque message ou conversation créé, pour ses deux participants seulement.

type State = {
  users: Array<Record<string, unknown>>
  conversations: Array<Record<string, unknown>>
  messages: Array<Record<string, unknown>>
}

function makeState(): State {
  return {
    users: [
      { id: 1, nickname: 'Thibaut' },
      { id: 2, nickname: 'Jeremie' },
      { id: 3, nickname: 'Patrick' },
      { id: 4, nickname: 'Elodie' },
    ],
    conversations: [
      { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: null },
    ],
    messages: [],
  }
}

/** Base minimale, comme req.app.db de json-server (lowdb). */
function makeDb(state: State) {
  return {
    getState: () => state,
    get: (collection: 'conversations') => ({
      insert: (item: Record<string, unknown>) => ({
        value: () => {
          const created = { ...item, id: state[collection].length + 1 }
          state[collection].push(created)
          return created
        },
      }),
    }),
    write: jest.fn(),
  }
}

/** Réponse HTTP simulée : garde ce qui est écrit dans le flux. */
class FakeResponse extends EventEmitter {
  statusCode = 200
  headers: Record<string, string> = {}
  chunks: string[] = []
  ended = false
  writeHead(status: number, headers: Record<string, string>) {
    this.statusCode = status
    Object.assign(this.headers, headers)
    return this
  }
  status(code: number) {
    this.statusCode = code
    return this
  }
  json = jest.fn()
  write(chunk: string) {
    this.chunks.push(chunk)
    return true
  }
  flushHeaders = jest.fn()
  end() {
    this.ended = true
  }
  /** Signaux reçus (lignes `data:`), décodés. */
  get events() {
    return this.chunks
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => JSON.parse(chunk.slice('data: '.length)))
  }
}

const openRequests: EventEmitter[] = []

function request(state: State, { method = 'GET', url, query = {}, body }: { method?: string; url: string; query?: Record<string, string>; body?: unknown }) {
  const req = Object.assign(new EventEmitter(), { method, url, query, body, app: { db: makeDb(state) } })
  const res = new FakeResponse()
  const next = jest.fn()
  conversationsMiddleware(req, res, next)
  openRequests.push(req)
  return { req, res, next }
}

/** Abonné au flux d'un utilisateur. */
const listen = (state: State, userId: string) =>
  request(state, { url: `/events?userId=${userId}`, query: { userId } }).res

/** POST /messages/:id tel que le voit le middleware (réécrit par routes.json), puis la réponse de json-server. */
function postMessage(state: State, conversationId: number, status = 201) {
  const { res, next } = request(state, {
    method: 'POST',
    url: `/messages?conversationId=${conversationId}`,
    query: { conversationId: String(conversationId) },
    body: { conversationId, authorId: 1, body: 'Bonjour', timestamp: 1700000000 },
  })
  // Le middleware laisse json-server créer le message.
  expect(next).toHaveBeenCalled()
  res.statusCode = status
  res.emit('finish')
}

afterEach(() => {
  // Fermer les flux ouverts : les abonnés ne passent pas d'un test à l'autre.
  openRequests.splice(0).forEach((req) => req.emit('close'))
  jest.useRealTimers()
})

describe('flux temps réel (SSE)', () => {
  it('ouvre un flux SSE qui reste ouvert, sans compression ni cache (sinon les signaux restent bloqués)', () => {
    const { res, next } = request(makeState(), { url: '/events?userId=1', query: { userId: '1' } })

    expect(next).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(200)
    expect(res.headers['Content-Type']).toBe('text/event-stream')
    expect(res.headers['Cache-Control']).toBe('no-cache, no-transform')
    expect(res.ended).toBe(false)
  })

  it('refuse un identifiant invalide (400)', () => {
    const { res } = request(makeState(), { url: '/events?userId=abc', query: { userId: 'abc' } })

    expect(res.statusCode).toBe(400)
  })

  it('un nouveau message prévient ses deux participants, et personne d’autre', () => {
    const state = makeState()
    const thibaut = listen(state, '1')
    const jeremie = listen(state, '2')
    const patrick = listen(state, '3')

    postMessage(state, 1)

    expect(thibaut.events).toEqual([{ conversationId: 1 }])
    expect(jeremie.events).toEqual([{ conversationId: 1 }])
    expect(patrick.events).toEqual([])
  })

  it("un envoi refusé par l'API ne prévient personne", () => {
    const state = makeState()
    const thibaut = listen(state, '1')

    postMessage(state, 1, 500)

    expect(thibaut.events).toEqual([])
  })

  it('une conversation créée prévient le destinataire (elle apparaît dans sa liste)', () => {
    const state = makeState()
    const elodie = listen(state, '4')

    request(state, { method: 'POST', url: '/conversations?senderId=3', query: { senderId: '3' }, body: { recipientId: 4 } })

    expect(elodie.events).toEqual([{ conversationId: 2 }])
  })

  it("une conversation qui existait déjà (200) ne prévient personne : rien n'a changé", () => {
    const state = makeState()
    const jeremie = listen(state, '2')

    request(state, { method: 'POST', url: '/conversations?senderId=1', query: { senderId: '1' }, body: { recipientId: 2 } })

    expect(jeremie.events).toEqual([])
  })

  it('un flux fermé par le navigateur ne reçoit plus rien', () => {
    const state = makeState()
    const { req, res } = request(state, { url: '/events?userId=1', query: { userId: '1' } })

    req.emit('close')
    postMessage(state, 1)

    expect(res.events).toEqual([])
  })

  it(`envoie un signe de vie toutes les ${HEARTBEAT_MS / 1000} s (les proxys coupent une connexion muette)`, () => {
    jest.useFakeTimers()
    const res = listen(makeState(), '1')
    const before = res.chunks.length

    jest.advanceTimersByTime(HEARTBEAT_MS)

    expect(res.chunks.slice(before)).toEqual([': ping\n\n'])
  })
})
