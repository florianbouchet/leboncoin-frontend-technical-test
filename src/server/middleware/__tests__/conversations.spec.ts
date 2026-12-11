/**
 * @jest-environment node
 */
import jsonServer from 'json-server'
import conversationsMiddleware from '../conversations'

type State = {
  conversations: Array<Record<string, unknown>>
  messages: Array<Record<string, unknown>>
}

function makeState(): State {
  return {
    conversations: [
      // Je suis l'expéditeur ; lastMessageTimestamp stocké volontairement faux.
      { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 111 },
      // Je suis le destinataire ; aucun message (cas réel de la conversation 3 des données de départ).
      { id: 3, senderId: 4, senderNickname: 'Elodie', recipientId: 1, recipientNickname: 'Thibaut', lastMessageTimestamp: 1625648667 },
      // Pas la mienne.
      { id: 5, senderId: 2, senderNickname: 'Jeremie', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: 1 },
    ],
    messages: [
      { id: 1, conversationId: 1, authorId: 1, timestamp: 1625637849, body: 'a' },
      { id: 2, conversationId: 1, authorId: 2, timestamp: 1625648667, body: 'b' },
      { id: 3, conversationId: 1, authorId: 1, timestamp: 1625637867, body: 'c' },
    ],
  }
}

/** Requête telle que la voit le middleware après la réécriture de routes.json. */
interface FakeRequest {
  method?: string
  url?: string
  query?: Record<string, string>
}

function call(state: State, { method = 'GET', url = '/conversations?senderId=1', query = { senderId: '1' } }: FakeRequest = {}) {
  const req = { method, url, query, app: { db: { getState: () => state } } }
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
  const next = jest.fn()
  conversationsMiddleware(req, res, next)
  return { res, next, body: res.json.mock.calls[0]?.[0] as Array<Record<string, unknown>> | undefined }
}

describe('middleware des conversations (API)', () => {
  it("renvoie les conversations où l'utilisateur est expéditeur OU destinataire", () => {
    const { res, body } = call(makeState())

    expect(res.status).toHaveBeenCalledWith(200)
    expect(body?.map((conversation) => conversation.id)).toEqual([1, 3])
  })

  it('calcule lastMessageTimestamp à partir du message le plus récent', () => {
    const { body } = call(makeState())

    expect(body?.find((conversation) => conversation.id === 1)?.lastMessageTimestamp).toBe(1625648667)
  })

  it("renvoie null pour une conversation sans message, plutôt qu'une date qui ne correspond à rien", () => {
    const { body } = call(makeState())

    expect(body?.find((conversation) => conversation.id === 3)?.lastMessageTimestamp).toBeNull()
  })

  it('lit la base à jour : une conversation ou un message créé apparaît sans redémarrer le serveur', () => {
    const state = makeState()
    call(state)

    // Ce que fait json-server sur un POST : il modifie la base en mémoire.
    state.conversations.push({ id: 6, senderId: 1, senderNickname: 'Thibaut', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: 0 })
    state.messages.push({ id: 4, conversationId: 6, authorId: 1, timestamp: 1700000000, body: 'Nouveau' })

    const { body } = call(state)
    expect(body?.find((conversation) => conversation.id === 6)?.lastMessageTimestamp).toBe(1700000000)
  })

  it('ne modifie pas la base (le calcul se fait sur une copie)', () => {
    const state = makeState()
    call(state)

    expect(state.conversations[0].lastMessageTimestamp).toBe(111)
  })

  it.each<FakeRequest>([
    { method: 'GET', url: '/messages?conversationId=1', query: { conversationId: '1' } },
    { method: 'POST', url: '/conversations', query: {} },
  ])('laisse json-server traiter les autres requêtes ($method $url)', (request) => {
    const { res, next } = call(makeState(), request)

    expect(next).toHaveBeenCalled()
    expect(res.json).not.toHaveBeenCalled()
  })
})

// Création : la route documentée POST /conversations/:userId (réécrite en /conversations?senderId=…).
// Base réelle de json-server (lowdb en mémoire) : on vérifie que la conversation est vraiment enregistrée.
describe('middleware des conversations : création (API)', () => {
  function makeDb() {
    return jsonServer.router({
      users: [
        { id: 1, nickname: 'Thibaut', token: 'x' },
        { id: 2, nickname: 'Jeremie', token: 'x' },
        { id: 3, nickname: 'Patrick', token: 'x' },
      ],
      conversations: [
        { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 0 },
      ],
      messages: [{ id: 1, conversationId: 1, authorId: 2, timestamp: 1625648667, body: 'a' }],
    }).db
  }

  type Db = ReturnType<typeof makeDb>

  function post(db: Db, senderId: string, body: unknown) {
    const req = { method: 'POST', url: `/conversations?senderId=${senderId}`, query: { senderId }, body, app: { db } }
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
    const next = jest.fn()
    conversationsMiddleware(req, res, next)
    return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0], next }
  }

  const conversationsOf = (db: Db) => db.get('conversations').value() as Array<Record<string, unknown>>

  it("crée la conversation avec l'expéditeur de l'URL et les pseudos des deux comptes", () => {
    const db = makeDb()

    const { status, body } = post(db, '1', { recipientId: 3 })

    expect(status).toBe(201)
    expect(body).toEqual({
      id: 2,
      senderId: 1,
      senderNickname: 'Thibaut',
      recipientId: 3,
      recipientNickname: 'Patrick',
      lastMessageTimestamp: null,
    })
    expect(conversationsOf(db)).toHaveLength(2)
  })

  it('renvoie la conversation existante au lieu de créer un doublon, dans les deux sens', () => {
    const db = makeDb()

    const sameDirection = post(db, '1', { recipientId: 2 })
    const otherDirection = post(db, '2', { recipientId: 1 })

    expect(sameDirection.status).toBe(200)
    expect(sameDirection.body).toMatchObject({ id: 1, lastMessageTimestamp: 1625648667 })
    expect(otherDirection.status).toBe(200)
    expect(otherDirection.body).toMatchObject({ id: 1 })
    expect(conversationsOf(db)).toHaveLength(1)
  })

  it('refuse une conversation avec soi-même', () => {
    const db = makeDb()

    expect(post(db, '1', { recipientId: 1 }).status).toBe(400)
    expect(conversationsOf(db)).toHaveLength(1)
  })

  it.each([{}, { recipientId: 'abc' }, { recipientId: 0 }, { recipientId: 1.5 }, null])(
    'refuse un destinataire invalide (%p)',
    (body) => {
      const db = makeDb()

      expect(post(db, '1', body).status).toBe(400)
      expect(conversationsOf(db)).toHaveLength(1)
    },
  )

  it("refuse un compte inexistant, qu'il soit expéditeur ou destinataire", () => {
    const db = makeDb()

    expect(post(db, '1', { recipientId: 99 }).status).toBe(404)
    expect(post(db, '99', { recipientId: 2 }).status).toBe(404)
    expect(conversationsOf(db)).toHaveLength(1)
  })

  it('rend la conversation créée visible aussitôt pour les deux participants', () => {
    const db = makeDb()
    post(db, '1', { recipientId: 3 })

    const listOf = (userId: string) => {
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
      conversationsMiddleware(
        { method: 'GET', url: `/conversations?senderId=${userId}`, query: { senderId: userId }, app: { db } },
        res,
        jest.fn(),
      )
      return (res.json.mock.calls[0][0] as Array<{ id: number }>).map((conversation) => conversation.id)
    }

    expect(listOf('1')).toEqual([1, 2])
    expect(listOf('3')).toEqual([2])
  })
})
