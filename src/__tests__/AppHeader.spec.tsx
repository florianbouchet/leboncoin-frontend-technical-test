import { fireEvent, screen } from '@testing-library/react'
import { AppHeader } from '../components/AppHeader/AppHeader'
import { request } from '../api/client'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { renderWithClient } from '../test/renderWithClient'

const mockReplace = jest.fn()
jest.mock('next/router', () => ({
  useRouter: () => ({ query: {}, isReady: true, asPath: '/conversations/3', replace: mockReplace }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

beforeEach(() => {
  mockReplace.mockReset()
  mockedRequest.mockReset()
  mockedRequest.mockResolvedValue([{ id: 1, nickname: 'Thibaut', token: 'xxxx' }])
})

describe('En-tête de session', () => {
  it('affiche le compte connecté', async () => {
    renderWithClient(<AppHeader />)

    expect(await screen.findByText(/connecté en tant que/i)).toHaveTextContent('Connecté en tant que Thibaut')
    expect(mockedRequest).toHaveBeenCalledWith('/user/1', expect.anything())
  })

  it('déconnecte : session supprimée, cache vidé, retour à la connexion', async () => {
    const { queryClient } = renderWithClient(<AppHeader />)
    queryClient.setQueryData(['conversations', 1], ['donnée privée'])

    fireEvent.click(await screen.findByRole('button', { name: /se déconnecter/i }))

    expect(getLoggedUserId()).toBeNull()
    expect(queryClient.getQueryData(['conversations', 1])).toBeUndefined()
    expect(mockReplace).toHaveBeenCalledWith('/connexion')
  })

  it("n'affiche rien si personne n'est connecté", () => {
    const { container } = renderWithClient(<AppHeader />, { userId: null })

    expect(container).toBeEmptyDOMElement()
  })

  it('renvoie vers la connexion si la session a disparu (page déjà chargée, cookie supprimé)', () => {
    renderWithClient(<AppHeader />, { userId: null })

    expect(mockReplace).toHaveBeenCalledWith('/connexion?next=%2Fconversations%2F3')
  })
})
