import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ConnectionBanner, RECOVERED_MESSAGE_MS } from '../components/ConnectionBanner/ConnectionBanner'
import Home from '../pages'
import NewConversationPage from '../pages/conversations/nouvelle'
import { request } from '../api/client'
import { ApiError } from '../api/errors'
import type { Conversation } from '../types/conversation'
import type { User } from '../types/user'
import { renderWithClient } from '../test/renderWithClient'

// Échecs silencieux : un rechargement en arrière-plan échoue alors que des données sont déjà affichées.
// Sans signal, l'utilisateur lirait des données périmées sans le savoir.

jest.mock('next/router', () => ({
  useRouter: () => ({ query: {}, isReady: true, asPath: '/', push: jest.fn(), replace: jest.fn() }),
}))
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const conversations: Conversation[] = [
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625648667 },
]
const users: User[] = [
  { id: 1, nickname: 'Thibaut', token: 'x' },
  { id: 3, nickname: 'Patrick', token: 'x' },
]
const serverDown = () => Promise.reject(new ApiError('network', 'Impossible de joindre le serveur.'))

let online: boolean
beforeEach(() => {
  online = true
  mockedRequest.mockReset()
  mockedRequest.mockImplementation((path: string) => {
    if (!online) return serverDown()
    if (path === '/users') return Promise.resolve(users)
    return Promise.resolve(conversations)
  })
})

describe('bandeau de connexion (composant)', () => {
  it("n'affiche rien tant que tout va bien", () => {
    render(<ConnectionBanner failing={false} onRetry={jest.fn()} />)

    expect(screen.queryByText(/connexion/i)).not.toBeInTheDocument()
  })

  it('signale la connexion perdue, avec un bouton pour réessayer', () => {
    const onRetry = jest.fn()
    render(<ConnectionBanner failing onRetry={onRetry} />)

    expect(screen.getByText(/connexion au serveur perdue/i)).toHaveTextContent(/peuvent ne pas être à jour/i)
    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('annonce « Connexion rétablie » au retour, puis disparaît', () => {
    jest.useFakeTimers()
    const { rerender } = render(<ConnectionBanner failing onRetry={jest.fn()} />)

    rerender(<ConnectionBanner failing={false} onRetry={jest.fn()} />)
    expect(screen.getByText(/connexion rétablie/i)).toBeInTheDocument()
    expect(screen.queryByText(/connexion au serveur perdue/i)).not.toBeInTheDocument()

    act(() => jest.advanceTimersByTime(RECOVERED_MESSAGE_MS))
    expect(screen.queryByText(/connexion rétablie/i)).not.toBeInTheDocument()
    jest.useRealTimers()
  })

  it('est annoncé aux lecteurs d’écran sans couper la parole (zone aria-live polie)', () => {
    const { container } = render(<ConnectionBanner failing onRetry={jest.fn()} />)

    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent(/connexion au serveur perdue/i)
  })
})

describe('bandeau de connexion (pages)', () => {
  it('liste : garde les conversations affichées et signale le rechargement en échec', async () => {
    const { queryClient } = renderWithClient(<Home />)
    await screen.findByText('Jeremie')

    online = false
    await act(() => queryClient.refetchQueries())

    expect(await screen.findByText(/connexion au serveur perdue/i)).toBeInTheDocument()
    expect(screen.getByText('Jeremie')).toBeInTheDocument()

    online = true
    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }))
    expect(await screen.findByText(/connexion rétablie/i)).toBeInTheDocument()
  })

  it('nouvelle conversation : même signal si la liste des comptes ne se recharge pas', async () => {
    const { queryClient } = renderWithClient(<NewConversationPage />)
    await screen.findByText('Patrick')

    online = false
    await act(() => queryClient.refetchQueries())

    await waitFor(() => expect(screen.getByText(/connexion au serveur perdue/i)).toBeInTheDocument())
    expect(screen.getByText('Patrick')).toBeInTheDocument()
  })
})
