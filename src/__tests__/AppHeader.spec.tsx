import { fireEvent, screen } from '@testing-library/react'
import { AppHeader } from '../components/AppHeader/AppHeader'
import { request } from '../api/client'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { getNetworkSimulation, setNetworkSimulation } from '../api/networkSimulation'
import { renderWithClient } from '../test/renderWithClient'

const mockReplace = jest.fn()
jest.mock('next/router', () => ({
  useRouter: () => ({ query: {}, isReady: true, asPath: '/conversations/3', replace: mockReplace }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

afterEach(() => {
  setNetworkSimulation('normal')
})

beforeEach(() => {
  mockReplace.mockReset()
  mockedRequest.mockReset()
  mockedRequest.mockResolvedValue([{ id: 1, nickname: 'Thibaut', token: 'xxxx' }])
})

describe('En-tête de session', () => {
  it('affiche le compte connecté', async () => {
    renderWithClient(<AppHeader />)

    // Toute la ligne : le préfixe est dans son propre élément (masqué visuellement sur mobile).
    expect((await screen.findByText(/connecté en tant que/i)).closest('p')).toHaveTextContent('Connecté en tant que Thibaut')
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

  // Le serveur ne connaît pas la session (rendu statique) : le bandeau apparaît après l'hydratation.
  // Sans place réservée, il pousserait toute la page vers le bas (décalage mesuré par Lighthouse).
  it("réserve la place du bandeau, vide, tant qu'aucune session n'est lue (aucun décalage de la page)", () => {
    const { container } = renderWithClient(<AppHeader />, { userId: null })

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstElementChild).toBeEmptyDOMElement()
    expect(container.firstElementChild).toHaveClass('header')
  })

  it('renvoie vers la connexion si la session a disparu (page déjà chargée, cookie supprimé)', () => {
    renderWithClient(<AppHeader />, { userId: null })

    expect(mockReplace).toHaveBeenCalledWith('/connexion?next=%2Fconversations%2F3')
  })

  it('propose de simuler une panne réseau, et signale quand elle est active', async () => {
    renderWithClient(<AppHeader />)

    const select = screen.getByRole('combobox', { name: /réseau/i })
    expect(select).toHaveValue('normal')
    expect(screen.queryByText(/panne simulée/i)).not.toBeInTheDocument()

    fireEvent.change(select, { target: { value: 'unreachable' } })

    expect(getNetworkSimulation()).toBe('unreachable')
    expect(screen.getByRole('status')).toHaveTextContent(/panne simulée/i)
    expect(
      Array.from((select as HTMLSelectElement).options).map((option) => option.value),
    ).toEqual(['normal', 'unreachable', 'server-error', 'slow'])
  })
})
