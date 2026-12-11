import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import ConversationPage from '../pages/conversations/[id]'
import { request } from '../api/client'
import { ApiError } from '../api/errors'
import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import { renderWithClient } from '../test/renderWithClient'

jest.mock('next/router', () => ({
  useRouter: () => ({ query: { id: '3' }, isReady: true }),
}))

// Seul l'appel réseau est simulé : useSendMessage (mise à jour optimiste, retour arrière) tourne pour de vrai.
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const conversations: Conversation[] = [
  { id: 3, senderId: 4, senderNickname: 'Elodie', recipientId: 1, recipientNickname: 'Thibaut', lastMessageTimestamp: 1625648667 },
]

let storedMessages: Message[]
/** Réponse du prochain POST : par défaut, le message est enregistré comme le ferait json-server. */
let postResponse: (() => Promise<unknown>) | null

type RequestBody = { conversationId: number; authorId: number; body: string; timestamp: number }

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
  storedMessages = [
    { id: 10, conversationId: 3, authorId: 4, timestamp: 1625648667, body: 'Parfait, à demain !' },
  ]
  postResponse = null
  mockedRequest.mockReset()
  // Fausse API avec mémoire : un POST ajoute le message, le rechargement suivant le renvoie.
  mockedRequest.mockImplementation((path: string, options = {}) => {
    if (path === '/conversations/1') return Promise.resolve(conversations)
    if (path === '/messages/3' && options.method === 'POST') {
      if (postResponse) return postResponse()
      const created: Message = { id: storedMessages.length + 100, ...(options.body as RequestBody) }
      storedMessages = [...storedMessages, created]
      return Promise.resolve(created)
    }
    if (path === '/messages/3') return Promise.resolve(storedMessages)
    return Promise.reject(new Error(`Route inattendue : ${path}`))
  })
})

const postCalls = () => mockedRequest.mock.calls.filter(([, options]) => options?.method === 'POST')

async function renderConversation() {
  const { queryClient } = renderWithClient(<ConversationPage />)
  await screen.findByText('Parfait, à demain !')
  return {
    queryClient,
    field: screen.getByRole('textbox', { name: /message/i }),
    sendButton: screen.getByRole('button', { name: /envoyer/i }),
  }
}

function type(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

describe('Envoi de message', () => {
  it('envoie le message au clic, vide le champ et affiche le message', async () => {
    const { field, sendButton } = await renderConversation()

    type(field, '  À demain 10 h.  ')
    fireEvent.click(sendButton)

    expect(field).toHaveValue('')
    expect(await screen.findByText('À demain 10 h.')).toBeInTheDocument()
    expect(postCalls()).toHaveLength(1)
    expect(postCalls()[0][1]?.body).toMatchObject({ conversationId: 3, authorId: 1, body: 'À demain 10 h.' })
  })

  it('fait recharger la liste des conversations après un envoi (date et ordre du dernier message)', async () => {
    const { field, sendButton, queryClient } = await renderConversation()
    const conversationsLoads = () => mockedRequest.mock.calls.filter(([path]) => path === '/conversations/1').length
    const loadsBefore = conversationsLoads()

    type(field, 'Nouveau message')
    fireEvent.click(sendButton)

    await screen.findByText('Nouveau message')
    // La liste est rechargée (elle est affichée ici, dans l'en-tête) ou marquée périmée pour son prochain affichage.
    await waitFor(() =>
      expect(
        conversationsLoads() > loadsBefore || queryClient.getQueryState(['conversations', 1])?.isInvalidated,
      ).toBe(true),
    )
  })

  it('envoie avec Entrée, mais Maj+Entrée ne fait que passer à la ligne', async () => {
    const { field } = await renderConversation()

    type(field, 'Première ligne')
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true })
    expect(postCalls()).toHaveLength(0)

    fireEvent.keyDown(field, { key: 'Enter' })
    expect(await screen.findByText('Première ligne')).toBeInTheDocument()
    expect(postCalls()).toHaveLength(1)
  })

  it("n'envoie pas un message vide ou fait d'espaces", async () => {
    const { field, sendButton } = await renderConversation()

    expect(sendButton).toBeDisabled()
    type(field, '   ')
    expect(sendButton).toBeDisabled()
    fireEvent.keyDown(field, { key: 'Enter' })

    expect(postCalls()).toHaveLength(0)
  })

  it("n'envoie qu'une fois en cas de double clic ou de double Entrée", async () => {
    const { field, sendButton } = await renderConversation()

    type(field, 'Une seule fois')
    fireEvent.click(sendButton)
    fireEvent.click(sendButton)
    fireEvent.keyDown(field, { key: 'Enter' })

    expect(await screen.findByText('Une seule fois')).toBeInTheDocument()
    expect(postCalls()).toHaveLength(1)
  })

  it("affiche le message tout de suite, marqué « envoi en cours », avant la réponse du serveur", async () => {
    postResponse = () => new Promise(() => {})
    const { field, sendButton } = await renderConversation()

    type(field, 'Tout de suite')
    fireEvent.click(sendButton)

    const bubble = (await screen.findByText('Tout de suite')).closest('li') as HTMLElement
    expect(within(bubble).getByText(/envoi en cours/i)).toBeInTheDocument()
  })

  it('en cas d\'échec : retire le message, remet le texte dans le champ et explique l\'erreur', async () => {
    postResponse = () => Promise.reject(new ApiError('network', 'Le serveur ne répond pas.'))
    const { field, sendButton } = await renderConversation()

    type(field, 'Message important')
    fireEvent.click(sendButton)

    expect(await screen.findByRole('alert')).toHaveTextContent(/non envoyé.*Le serveur ne répond pas\./i)
    await waitFor(() => expect(field).toHaveValue('Message important'))
    expect(screen.queryByText('Message important', { selector: 'p' })).not.toBeInTheDocument()
  })

  it("signale l'échec tout de suite, même si le serveur ne répond plus du tout ensuite", async () => {
    const { field, sendButton } = await renderConversation()
    // Serveur figé : le POST échoue, puis le rechargement qui suit ne répond jamais.
    postResponse = () => Promise.reject(new ApiError('network', 'Le serveur ne répond pas.'))
    mockedRequest.mockImplementation((path: string, options = {}) =>
      options.method === 'POST' && postResponse ? postResponse() : new Promise(() => {}),
    )

    type(field, 'Message important')
    fireEvent.click(sendButton)

    expect(await screen.findByText(/non envoyé/i)).toBeInTheDocument()
    expect(field).toHaveValue('Message important')
  })

  it('garde les messages déjà affichés si le serveur tombe', async () => {
    const { field, sendButton } = await renderConversation()
    // Serveur coupé : toutes les requêtes échouent désormais.
    mockedRequest.mockImplementation(() => Promise.reject(new ApiError('network', 'Le serveur ne répond pas.')))

    type(field, 'Message important')
    fireEvent.click(sendButton)

    expect(await screen.findByText(/non envoyé/i)).toBeInTheDocument()
    // Laisser le rechargement échouer, puis vérifier que la conversation est toujours là.
    await waitFor(() => expect(mockedRequest.mock.calls.filter(([path, options]) => path === '/messages/3' && !options?.method).length).toBeGreaterThan(1))
    expect(screen.getByText('Parfait, à demain !')).toBeInTheDocument()
    expect(screen.queryByText(/impossible de charger les messages/i)).not.toBeInTheDocument()
  })

  it("n'affiche le compteur qu'à l'approche de la limite de 1000 caractères", async () => {
    const { field } = await renderConversation()

    type(field, 'a'.repeat(899))
    expect(screen.queryByText(/\/ 1000/)).not.toBeInTheDocument()

    type(field, 'a'.repeat(950))
    expect(screen.getByText('950 / 1000')).toBeInTheDocument()
  })

  it('bloque l\'envoi au-delà de 1000 caractères, sans couper le texte', async () => {
    const { field, sendButton } = await renderConversation()

    type(field, 'a'.repeat(1001))

    expect(field).toHaveValue('a'.repeat(1001))
    expect(screen.getByText('1001 / 1000')).toBeInTheDocument()
    expect(sendButton).toBeDisabled()
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(postCalls()).toHaveLength(0)
  })
})
