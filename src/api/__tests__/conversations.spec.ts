import { request } from '../client'
import { createConversation } from '../conversations'

jest.mock('../client')
const mockedRequest = jest.mocked(request)

describe('createConversation', () => {
  it("appelle la route documentée et renvoie la conversation vue par l'utilisateur connecté", async () => {
    mockedRequest.mockResolvedValue({
      id: 4,
      senderId: 1,
      senderNickname: 'Thibaut',
      recipientId: 3,
      recipientNickname: 'Patrick',
      lastMessageTimestamp: null,
    })

    const conversation = await createConversation(1, 3)

    expect(mockedRequest).toHaveBeenCalledWith('/conversations/1', { method: 'POST', body: { recipientId: 3 } })
    expect(conversation).toEqual({ id: 4, otherUser: { id: 3, nickname: 'Patrick' }, lastMessageAt: null })
  })
})
