import { fromApiTimestamp, sortMessages, toChatMessage, toConversationSummary, toPublicUser } from '../mappers'

const conversation = {
  id: 1,
  senderId: 1,
  senderNickname: 'Thibaut',
  recipientId: 2,
  recipientNickname: 'Jeremie',
  lastMessageTimestamp: 1625637849,
}

describe('fromApiTimestamp', () => {
  it('convertit des secondes en Date', () => {
    expect(fromApiTimestamp(1625637849)?.toISOString()).toBe('2021-07-07T06:04:09.000Z')
  })

  it.each([undefined, null, 'abc', NaN, 0, -5])('renvoie null pour %p', (value) => {
    expect(fromApiTimestamp(value)).toBeNull()
  })
})

describe('toConversationSummary', () => {
  it("affiche le destinataire quand je suis l'expéditeur", () => {
    expect(toConversationSummary(conversation, 1).otherUser).toEqual({ id: 2, nickname: 'Jeremie' })
  })

  it("affiche l'expéditeur quand je suis le destinataire", () => {
    expect(toConversationSummary(conversation, 2).otherUser).toEqual({ id: 1, nickname: 'Thibaut' })
  })
})

describe('toChatMessage', () => {
  it('reconnaît mes messages', () => {
    const raw = { id: 1, conversationId: 1, authorId: 1, timestamp: 1625637849, body: 'Salut' }
    expect(toChatMessage(raw, 1).isMine).toBe(true)
    expect(toChatMessage(raw, 2).isMine).toBe(false)
  })
})

describe('sortMessages', () => {
  it('trie du plus ancien au plus récent, sans date à la fin', () => {
    const at = (id: number, seconds: number | null) => ({
      id,
      conversationId: 1,
      authorId: 1,
      body: '',
      isMine: true,
      sentAt: seconds === null ? null : new Date(seconds * 1000),
    })
    expect(sortMessages([at(1, 30), at(2, null), at(3, 10)]).map((m) => m.id)).toEqual([3, 1, 2])
  })
})

describe('toPublicUser', () => {
  it('retire le jeton', () => {
    expect(toPublicUser({ id: 1, nickname: 'Thibaut', token: 'xxxx' })).toEqual({ id: 1, nickname: 'Thibaut' })
  })
})
