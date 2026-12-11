import { fireEvent, screen, within } from '@testing-library/react'
import Home from '../pages'
import { request } from '../api/client'
import { ApiError, messageForStatus } from '../api/errors'
import type { Conversation } from '../types/conversation'
import { renderWithClient } from '../test/renderWithClient'

// Seul l'appel réseau est simulé : useConversations, getConversations et les mappers tournent pour de vrai.
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

// L'utilisateur connecté est 1 (getLoggedUserId). Données au format brut de l'API, timestamps en secondes.
const conversations: Conversation[] = [
  // 6 mai 2021 : la plus ancienne, je suis l'expéditeur
  { id: 2, senderId: 1, senderNickname: 'Thibaut', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: 1620284667 },
  // 7 juillet 2021 : la plus récente, je suis le DESTINATAIRE
  { id: 3, senderId: 4, senderNickname: 'Elodie', recipientId: 1, recipientNickname: 'Thibaut', lastMessageTimestamp: 1625648667 },
  // 7 juillet 2021, un peu plus tôt
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625637849 },
]

beforeEach(() => {
  mockedRequest.mockReset()
})

describe('Liste des conversations', () => {
  it("affiche toujours le nom de l'autre personne, que je sois expéditeur ou destinataire", async () => {
    mockedRequest.mockResolvedValue(conversations)
    renderWithClient(<Home />)

    expect(await screen.findByText('Elodie')).toBeInTheDocument()
    expect(screen.getByText('Patrick')).toBeInTheDocument()
    expect(screen.getByText('Jeremie')).toBeInTheDocument()
    expect(screen.queryByText('Thibaut')).not.toBeInTheDocument()
  })

  it('trie de la plus récente à la plus ancienne, chaque carte mène à sa conversation', async () => {
    mockedRequest.mockResolvedValue(conversations)
    renderWithClient(<Home />)

    const items = await screen.findAllByRole('listitem')
    expect(items.map((item) => within(item).getByRole('link').getAttribute('href'))).toEqual([
      '/conversations/3',
      '/conversations/1',
      '/conversations/2',
    ])
  })

  it('affiche la date lisible du dernier message', async () => {
    mockedRequest.mockResolvedValue(conversations)
    renderWithClient(<Home />)

    const elodie = (await screen.findByText('Elodie')).closest('li') as HTMLElement
    expect(within(elodie).getByText('7 juillet 2021')).toBeInTheDocument()
  })

  it('reste lisible sans date valide (pas de « Invalid Date »)', async () => {
    mockedRequest.mockResolvedValue([{ ...conversations[0], lastMessageTimestamp: 0 }])
    renderWithClient(<Home />)

    expect(await screen.findByText('Patrick')).toBeInTheDocument()
    expect(screen.queryByText(/invalid date/i)).not.toBeInTheDocument()
  })

  it('propose de démarrer une nouvelle conversation', async () => {
    mockedRequest.mockResolvedValue(conversations)
    renderWithClient(<Home />)

    expect(await screen.findByRole('link', { name: /nouvelle conversation/i })).toHaveAttribute(
      'href',
      '/conversations/nouvelle',
    )
  })

  it('annonce le chargement', () => {
    mockedRequest.mockReturnValue(new Promise(() => {}))
    renderWithClient(<Home />)

    expect(screen.getByRole('status')).toHaveTextContent(/chargement/i)
  })

  it("affiche un message si l'utilisateur n'a aucune conversation", async () => {
    mockedRequest.mockResolvedValue([])
    renderWithClient(<Home />)

    expect(await screen.findByText(/aucune conversation/i)).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('affiche une erreur claire et permet de réessayer', async () => {
    mockedRequest
      .mockRejectedValueOnce(new ApiError('http', messageForStatus(500), 500))
      .mockResolvedValueOnce(conversations)
    renderWithClient(<Home />)

    expect(await screen.findByRole('alert')).toHaveTextContent(messageForStatus(500))

    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }))

    expect(await screen.findByText('Elodie')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
