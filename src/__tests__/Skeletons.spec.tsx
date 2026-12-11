import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import Home from '../pages'
import ConversationPage from '../pages/conversations/[id]'
import NewConversationPage from '../pages/conversations/nouvelle'
import { request } from '../api/client'
import type { Conversation } from '../types/conversation'
import { renderWithClient } from '../test/renderWithClient'

// Squelettes de chargement : la forme de la page s'affiche tout de suite (pas de décalage à l'arrivée
// des données), le squelette est décoratif (ignoré des lecteurs d'écran), et un texte invisible
// annonce le chargement dans le role="status".

jest.mock('next/router', () => ({
  useRouter: () => ({ query: { id: '1' }, isReady: true, asPath: '/', push: jest.fn(), replace: jest.fn() }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const conversations: Conversation[] = [
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625648667 },
]
const never = () => new Promise(() => {})

/** Le chargement annoncé : texte invisible à l'écran, squelette décoratif à côté. */
function expectSkeleton(text: RegExp) {
  const status = screen.getByRole('status')
  expect(status).toHaveTextContent(text)
  expect(within(status).getByText(text)).toHaveClass('visually-hidden')
  expect(status.querySelector('[aria-hidden="true"]')).not.toBeNull()
}

beforeEach(() => {
  mockedRequest.mockReset()
})

describe('squelettes de chargement', () => {
  it('liste des conversations', async () => {
    mockedRequest.mockImplementation(never)
    const { container } = renderWithClient(<Home />)

    expectSkeleton(/chargement des conversations/i)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('en-tête de conversation, tant que la conversation charge', async () => {
    mockedRequest.mockImplementation(never)
    const { container } = renderWithClient(<ConversationPage />)

    expectSkeleton(/chargement de la conversation/i)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('messages, une fois la conversation connue', async () => {
    mockedRequest.mockImplementation((path: string) => (path === '/conversations/1' ? Promise.resolve(conversations) : never()))
    const { container } = renderWithClient(<ConversationPage />)

    // L'en-tête réel est affiché, seuls les messages sont en squelette.
    expect(await screen.findByRole('heading', { name: 'Jeremie - Vous' })).toBeInTheDocument()
    expectSkeleton(/chargement des messages/i)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('nouvelle conversation', async () => {
    mockedRequest.mockImplementation(never)
    const { container } = renderWithClient(<NewConversationPage />)

    expectSkeleton(/chargement des comptes/i)
    expect(await axe(container)).toHaveNoViolations()
  })
})
