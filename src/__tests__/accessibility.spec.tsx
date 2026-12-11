import { screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import Home from '../pages'
import ConversationPage from '../pages/conversations/[id]'
import NewConversationPage from '../pages/conversations/nouvelle'
import LoginPage from '../pages/connexion'
import { AppHeader } from '../components/AppHeader/AppHeader'
import { request } from '../api/client'
import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import type { User } from '../types/user'
import { renderWithClient } from '../test/renderWithClient'

// Règles d'accessibilité automatisables (axe-core) sur chaque écran, données chargées.
// Limite : jsdom ne calcule pas les couleurs, les contrastes sont vérifiés par Lighthouse sur la démo.

jest.mock('next/router', () => ({
  useRouter: () => ({ query: { id: '1' }, isReady: true, asPath: '/', push: jest.fn(), replace: jest.fn() }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const users: User[] = [
  { id: 1, nickname: 'Thibaut', token: 'x' },
  { id: 2, nickname: 'Jeremie', token: 'x' },
  { id: 3, nickname: 'Patrick', token: 'x' },
]
const conversations: Conversation[] = [
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625648667 },
]
const messages: Message[] = [
  { id: 1, conversationId: 1, authorId: 2, timestamp: 1625648000, body: 'Bonjour !' },
  { id: 2, conversationId: 1, authorId: 1, timestamp: 1625648667, body: 'Bonjour Jeremie.' },
]

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
  mockedRequest.mockReset()
  mockedRequest.mockImplementation((path: string) => {
    if (path === '/users') return Promise.resolve(users)
    if (path === '/user/1') return Promise.resolve([users[0]])
    if (path === '/conversations/1') return Promise.resolve(conversations)
    if (path === '/messages/1') return Promise.resolve(messages)
    return Promise.reject(new Error(`Route inattendue : ${path}`))
  })
})

describe('accessibilité (axe)', () => {
  it('liste des conversations', async () => {
    const { container } = renderWithClient(<Home />)
    await screen.findByText('Jeremie')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('conversation', async () => {
    const { container } = renderWithClient(<ConversationPage />)
    await screen.findByText('Bonjour Jeremie.')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('nouvelle conversation', async () => {
    const { container } = renderWithClient(<NewConversationPage />)
    await screen.findByText('Patrick')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('connexion', async () => {
    const { container } = renderWithClient(<LoginPage />, { userId: null })

    expect(await axe(container)).toHaveNoViolations()
  })

  it('en-tête de session', async () => {
    const { container } = renderWithClient(<AppHeader />)
    await screen.findByText(/connecté en tant que/i)

    expect(await axe(container)).toHaveNoViolations()
  })
})
