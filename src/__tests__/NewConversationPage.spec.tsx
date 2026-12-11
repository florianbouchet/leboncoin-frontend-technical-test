import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import NewConversationPage from '../pages/conversations/nouvelle'
import { request } from '../api/client'
import { ApiError } from '../api/errors'
import type { Conversation } from '../types/conversation'
import type { User } from '../types/user'
import { renderWithClient } from '../test/renderWithClient'

const mockPush = jest.fn()
jest.mock('next/router', () => ({
  useRouter: () => ({ query: {}, isReady: true, asPath: '/conversations/nouvelle', push: mockPush, replace: jest.fn() }),
}))

// Seul l'appel réseau est simulé. L'utilisateur connecté est 1 (Thibaut).
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const users: User[] = [
  { id: 1, nickname: 'Thibaut', token: 'x' },
  { id: 2, nickname: 'Jeremie', token: 'x' },
  { id: 3, nickname: 'Patrick', token: 'x' },
]

// Une conversation existe déjà avec Jeremie, aucune avec Patrick.
const conversations: Conversation[] = [
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625648667 },
]

const created: Conversation = {
  id: 7, senderId: 1, senderNickname: 'Thibaut', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: null,
}

let postResponse: () => Promise<unknown>

beforeEach(() => {
  mockPush.mockReset()
  postResponse = () => Promise.resolve(created)
  mockedRequest.mockReset()
  mockedRequest.mockImplementation((path: string, options = {}) => {
    if (path === '/users') return Promise.resolve(users)
    if (path === '/conversations/1' && options.method === 'POST') return postResponse()
    if (path === '/conversations/1') return Promise.resolve(conversations)
    return Promise.reject(new Error(`Route inattendue : ${path}`))
  })
})

const postCalls = () => mockedRequest.mock.calls.filter(([, options]) => options?.method === 'POST')

async function renderPage() {
  const result = renderWithClient(<NewConversationPage />)
  await screen.findByText('Patrick')
  return result
}

describe('Nouvelle conversation', () => {
  it('propose tous les comptes sauf le mien', async () => {
    await renderPage()

    expect(screen.getByText('Jeremie')).toBeInTheDocument()
    expect(screen.getByText('Patrick')).toBeInTheDocument()
    expect(screen.queryByText('Thibaut')).not.toBeInTheDocument()
  })

  it('ouvre directement une conversation qui existe déjà, sans rien créer', async () => {
    await renderPage()

    const jeremie = screen.getByRole('link', { name: /jeremie/i })
    expect(jeremie).toHaveAttribute('href', '/conversations/1')
    expect(jeremie).toHaveTextContent(/conversation existante/i)
  })

  it("crée la conversation, l'ajoute à la liste en cache et l'ouvre", async () => {
    const { queryClient } = await renderPage()
    // Le rechargement de la liste qui suit la création ne répond pas : on vérifie l'ajout immédiat au cache,
    // pas le résultat du rechargement.
    const loadList = mockedRequest.getMockImplementation()
    mockedRequest.mockImplementation((path: string, options = {}) =>
      path === '/conversations/1' && !options.method ? new Promise(() => {}) : loadList!(path, options),
    )

    fireEvent.click(screen.getByRole('button', { name: /patrick/i }))

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/conversations/7'))
    expect(postCalls()).toEqual([['/conversations/1', { method: 'POST', body: { recipientId: 3 } }]])
    // Visible tout de suite au retour sur la liste, sans attendre de rechargement.
    const cached = queryClient.getQueryData<Array<{ id: number }>>(['conversations', 1])
    expect(cached?.map((conversation) => conversation.id)).toContain(7)
  })

  it("n'envoie qu'une création en cas de double clic", async () => {
    postResponse = () => new Promise(() => {})
    await renderPage()

    const patrick = screen.getByRole('button', { name: /patrick/i })
    fireEvent.click(patrick)
    fireEvent.click(patrick)

    // La requête part de façon asynchrone : on attend qu'elle parte, puis on vérifie qu'elle est seule.
    await waitFor(() => expect(postCalls()).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(postCalls()).toHaveLength(1)
  })

  it("explique l'échec de la création et permet de réessayer", async () => {
    postResponse = () => Promise.reject(new ApiError('network', 'Impossible de joindre le serveur.'))
    await renderPage()

    fireEvent.click(screen.getByRole('button', { name: /patrick/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur.')
    expect(mockPush).not.toHaveBeenCalled()

    postResponse = () => Promise.resolve(created)
    fireEvent.click(screen.getByRole('button', { name: /patrick/i }))
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/conversations/7'))
  })

  it('annonce le chargement des comptes', () => {
    mockedRequest.mockImplementation(() => new Promise(() => {}))
    renderWithClient(<NewConversationPage />)

    expect(screen.getByRole('status')).toHaveTextContent(/chargement/i)
  })

  it('explique si les comptes ne peuvent pas être chargés, et permet de réessayer', async () => {
    let attempts = 0
    mockedRequest.mockImplementation((path: string) => {
      if (path === '/users') {
        attempts += 1
        return attempts === 1 ? Promise.reject(new ApiError('network', 'Impossible de joindre le serveur.')) : Promise.resolve(users)
      }
      return Promise.resolve(conversations)
    })
    renderWithClient(<NewConversationPage />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Impossible de joindre le serveur.')
    fireEvent.click(within(alert).getByRole('button', { name: /réessayer/i }))

    expect(await screen.findByText('Patrick')).toBeInTheDocument()
  })

  it('permet de revenir à la liste', async () => {
    await renderPage()

    expect(screen.getByRole('link', { name: /retour aux conversations/i })).toHaveAttribute('href', '/')
  })
})
