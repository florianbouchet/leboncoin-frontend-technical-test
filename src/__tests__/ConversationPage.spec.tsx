import { fireEvent, screen } from '@testing-library/react'
import ConversationPage from '../pages/conversations/[id]'
import { request } from '../api/client'
import { ApiError, messageForStatus } from '../api/errors'
import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import { renderWithClient } from '../test/renderWithClient'

// L'id vient de l'URL : on simule le routeur de Next.js.
let mockQuery: Record<string, string> = {}
jest.mock('next/router', () => ({
  useRouter: () => ({ query: mockQuery, isReady: true }),
}))

// Seul l'appel réseau est simulé : hooks, fonctions d'API et mappers tournent pour de vrai.
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

// L'utilisateur connecté est 1 (getLoggedUserId). Format brut de l'API, timestamps en secondes.
const conversations: Conversation[] = [
  { id: 3, senderId: 4, senderNickname: 'Elodie', recipientId: 1, recipientNickname: 'Thibaut', lastMessageTimestamp: 1625648667 },
]

const messages: Message[] = [
  // 6 mai 2021 : deux messages d'Elodie à la suite
  { id: 10, conversationId: 3, authorId: 4, timestamp: 1620284667, body: "Bonjour, l'annonce est toujours disponible ?" },
  { id: 11, conversationId: 3, authorId: 4, timestamp: 1620284700, body: 'Je peux passer demain.' },
  // 7 juillet 2021 : ma réponse, puis Elodie
  { id: 12, conversationId: 3, authorId: 1, timestamp: 1625648000, body: 'Oui, toujours disponible.' },
  { id: 13, conversationId: 3, authorId: 4, timestamp: 1625648667, body: 'Parfait, à demain !' },
]

/** Répond selon la route demandée, comme le ferait json-server. */
function mockApi({ messagesResponse = Promise.resolve(messages) }: { messagesResponse?: Promise<unknown> } = {}) {
  mockedRequest.mockImplementation((path: string) => {
    if (path === '/conversations/1') return Promise.resolve(conversations)
    if (path.startsWith('/messages/')) return messagesResponse
    return Promise.reject(new Error(`Route inattendue : ${path}`))
  })
}

const scrollIntoView = jest.fn()

beforeAll(() => {
  // jsdom n'implémente pas le défilement.
  Element.prototype.scrollIntoView = scrollIntoView
})

beforeEach(() => {
  mockedRequest.mockReset()
  scrollIntoView.mockClear()
  mockQuery = { id: '3' }
})

describe('Page conversation', () => {
  it("affiche l'en-tête du croquis : retour, « Elodie - Vous » et la date du dernier message", async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Elodie - Vous' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /retour aux conversations/i })).toHaveAttribute('href', '/')
    expect(await screen.findByText('Dernier message le 7 juillet 2021 à 11:04')).toBeInTheDocument()
  })

  it('affiche les messages dans l\'ordre, avec un séparateur à chaque changement de jour', async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    await screen.findByText('Parfait, à demain !')
    const items = screen.getAllByRole('listitem').map((item) => item.textContent ?? '')

    expect(items).toHaveLength(6)
    expect(items[0]).toBe('6 mai 2021')
    expect(items[1]).toContain("Bonjour, l'annonce est toujours disponible ?")
    expect(items[2]).toContain('Je peux passer demain.')
    expect(items[3]).toBe('7 juillet 2021')
    expect(items[4]).toContain('Oui, toujours disponible.')
    expect(items[5]).toContain('Parfait, à demain !')
  })

  it("n'affiche le prénom de l'autre qu'au premier message d'une série, et signale mes messages", async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    await screen.findByText('Parfait, à demain !')
    const items = screen.getAllByRole('listitem')

    expect(items[1]).toHaveTextContent(/^Elodie/)
    expect(items[2]).not.toHaveTextContent('Elodie')
    // « Vous » est lu par les lecteurs d'écran (le croquis ne l'affiche pas).
    expect(items[4]).toHaveTextContent(/^Vous/)
    expect(items[5]).toHaveTextContent(/^Elodie/)
  })

  // Heures de Paris (été, UTC+2) : 10 → 09:04, 11 → 09:05 (même série), 12 → 10:53, 13 → 11:04.
  it("affiche l'heure sous le dernier message de chaque série", async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    await screen.findByText('Parfait, à demain !')
    const visibleTime = (item: HTMLElement) => item.querySelector('time')?.textContent ?? null
    const items = screen.getAllByRole('listitem')

    expect(visibleTime(items[1])).toBeNull()
    expect(visibleTime(items[2])).toBe('09:05')
    expect(visibleTime(items[4])).toBe('10:53')
    expect(visibleTime(items[5])).toBe('11:04')
  })

  it("commence une nouvelle série après 5 minutes sans message (prénom et heure de nouveau affichés)", async () => {
    mockApi({
      messagesResponse: Promise.resolve([
        { id: 20, conversationId: 3, authorId: 4, timestamp: 1620284667, body: 'Premier' }, // 09:04
        { id: 21, conversationId: 3, authorId: 4, timestamp: 1620285627, body: 'Seize minutes plus tard' }, // 09:20
      ]),
    })
    renderWithClient(<ConversationPage />)

    await screen.findByText('Seize minutes plus tard')
    const [, first, second] = screen.getAllByRole('listitem')

    expect(first).toHaveTextContent(/^Elodie/)
    expect(first.querySelector('time')).toHaveTextContent('09:04')
    expect(second).toHaveTextContent(/^Elodie/)
    expect(second.querySelector('time')).toHaveTextContent('09:20')
  })

  it("annonce l'heure de chaque message aux lecteurs d'écran, même au milieu d'une série", async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    await screen.findByText('Parfait, à demain !')
    const items = screen.getAllByRole('listitem')

    // Le message 10 n'affiche pas d'heure, mais la lit (texte invisible).
    expect(items[1]).toHaveTextContent('09:04')
    expect(items[4]).toHaveTextContent(/^Vous, 10:53/)
    // L'heure affichée n'est pas lue une deuxième fois.
    expect(items[2].querySelector('time')).toHaveAttribute('aria-hidden', 'true')
  })

  it('place les messages dans une zone annoncée aux lecteurs d\'écran et défile jusqu\'au dernier', async () => {
    mockApi()
    renderWithClient(<ConversationPage />)

    await screen.findByText('Parfait, à demain !')
    expect(screen.getByRole('log')).toBeInTheDocument()
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it("affiche un message contenant du HTML en texte brut, sans jamais l'interpréter", async () => {
    // Les messages viennent d'autres utilisateurs : du HTML injecté ne doit créer aucun élément.
    const injected = '<img src="x" onerror="alert(1)"> <b>gras</b>'
    mockApi({ messagesResponse: Promise.resolve([{ ...messages[0], body: injected }]) })
    renderWithClient(<ConversationPage />)

    const log = await screen.findByRole('log')
    expect(await screen.findByText(injected)).toBeInTheDocument()
    expect(log.querySelector('img, b, [onerror]')).toBeNull()
  })

  it('annonce le chargement', () => {
    mockApi({ messagesResponse: new Promise(() => {}) })
    renderWithClient(<ConversationPage />)

    expect(screen.getByRole('status')).toHaveTextContent(/chargement/i)
  })

  it('affiche un message si la conversation ne contient encore aucun message', async () => {
    mockApi({ messagesResponse: Promise.resolve([]) })
    renderWithClient(<ConversationPage />)

    expect(await screen.findByText(/aucun message/i)).toBeInTheDocument()
  })

  it("n'affiche pas de « Dernier message » quand la conversation n'en contient aucun (données de l'API incohérentes)", async () => {
    // Cas réel des données de départ : la conversation 3 a un lastMessageTimestamp, mais aucun message.
    mockApi({ messagesResponse: Promise.resolve([]) })
    renderWithClient(<ConversationPage />)

    await screen.findByText(/aucun message/i)
    expect(screen.queryByText(/dernier message/i)).not.toBeInTheDocument()
  })

  it('affiche une erreur claire et permet de réessayer', async () => {
    let attempts = 0
    mockedRequest.mockImplementation((path: string) => {
      if (path === '/conversations/1') return Promise.resolve(conversations)
      attempts += 1
      return attempts === 1
        ? Promise.reject(new ApiError('http', messageForStatus(500), 500))
        : Promise.resolve(messages)
    })
    renderWithClient(<ConversationPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent(messageForStatus(500))

    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }))

    expect(await screen.findByText('Parfait, à demain !')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it("indique une conversation introuvable si l'id n'est pas l'une de mes conversations", async () => {
    mockQuery = { id: '99' }
    mockApi()
    renderWithClient(<ConversationPage />)

    expect(await screen.findByText(/conversation introuvable/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /retour aux conversations/i })).toHaveAttribute('href', '/')
    // On ne charge pas les messages d'une conversation qui n'est pas la mienne.
    expect(mockedRequest).not.toHaveBeenCalledWith('/messages/99', expect.anything())
  })

  it("indique une conversation introuvable si l'id n'est pas un nombre", async () => {
    mockQuery = { id: 'abc' }
    mockApi()
    renderWithClient(<ConversationPage />)

    expect(await screen.findByText(/conversation introuvable/i)).toBeInTheDocument()
    expect(mockedRequest).not.toHaveBeenCalledWith(expect.stringMatching(/^\/messages\//), expect.anything())
  })
})
