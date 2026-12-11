import { fireEvent, screen, waitFor } from '@testing-library/react'
import LoginPage from '../pages/connexion'
import { request } from '../api/client'
import { ApiError } from '../api/errors'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { logOut } from '../utils/session'
import { renderWithClient } from '../test/renderWithClient'

let mockQuery: Record<string, string> = {}
const mockReplace = jest.fn()
jest.mock('next/router', () => ({
  useRouter: () => ({ query: mockQuery, isReady: true, replace: mockReplace }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

beforeEach(() => {
  mockQuery = {}
  mockReplace.mockReset()
  mockedRequest.mockReset()
  mockedRequest.mockImplementation((path: string) =>
    Promise.resolve(path === '/user/2' ? [{ id: 2, nickname: 'Jeremie', token: 'xxxx' }] : []),
  )
})

afterEach(() => {
  logOut()
})

function renderLogin() {
  const result = renderWithClient(<LoginPage />, { userId: null })
  return {
    ...result,
    field: screen.getByRole('textbox', { name: /identifiant du compte/i }),
    submit: screen.getByRole('button', { name: /se connecter/i }),
  }
}

function logInAs(field: HTMLElement, submit: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
  fireEvent.click(submit)
}

describe('Page de connexion', () => {
  it("connecte le compte saisi et renvoie à l'accueil", async () => {
    const { field, submit } = renderLogin()

    logInAs(field, submit, '2')

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'))
    expect(getLoggedUserId()).toBe(2)
  })

  it('renvoie à la page demandée avant la connexion', async () => {
    mockQuery = { next: '/conversations/3' }
    const { field, submit } = renderLogin()

    logInAs(field, submit, '2')

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/conversations/3'))
  })

  // Les deux derniers trompent une simple vérification de préfixe : le navigateur retire
  // tabulations et retours à la ligne des URL, « /\t/exemple.com » devient « //exemple.com ».
  // Les deux suivants passent la comparaison d'origine, mais le chemin normalisé devient « //exemple.com ».
  it.each([
    'https://exemple.com',
    '//exemple.com',
    'javascript:alert(1)',
    '/\\exemple.com',
    '/\t/exemple.com',
    '/\n/exemple.com',
    '/.//exemple.com',
    '/./\\exemple.com',
  ])(
    "ignore une adresse de retour externe (%s) et renvoie à l'accueil",
    async (next) => {
      mockQuery = { next }
      const { field, submit } = renderLogin()

      logInAs(field, submit, '2')

      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'))
    },
  )

  it('vide le cache du compte précédent à la connexion', async () => {
    const { field, submit, queryClient } = renderLogin()
    queryClient.setQueryData(['conversations', 1], ['ancienne donnée'])

    logInAs(field, submit, '2')

    await waitFor(() => expect(mockReplace).toHaveBeenCalled())
    expect(queryClient.getQueryData(['conversations', 1])).toBeUndefined()
  })

  it.each(['abc', '0', '-1', '1.5', ''])('refuse un identifiant mal formé (« %s ») sans appeler le serveur', (value) => {
    const { field, submit } = renderLogin()

    logInAs(field, submit, value)

    expect(screen.getByRole('alert')).toHaveTextContent(/nombre entier positif/i)
    expect(mockedRequest).not.toHaveBeenCalled()
    expect(getLoggedUserId()).toBeNull()
  })

  it('renvoie un compte déjà connecté vers la page demandée, sans appeler le serveur', async () => {
    mockQuery = { next: '/conversations/3' }
    renderWithClient(<LoginPage />, { userId: 1 })

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/conversations/3'))
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it("indique qu'aucun compte ne correspond", async () => {
    const { field, submit } = renderLogin()

    logInAs(field, submit, '99')

    expect(await screen.findByRole('alert')).toHaveTextContent(/aucun compte avec cet identifiant/i)
    expect(mockReplace).not.toHaveBeenCalled()
    expect(getLoggedUserId()).toBeNull()
  })

  it('explique clairement si le serveur ne répond pas', async () => {
    mockedRequest.mockRejectedValue(new ApiError('network', 'Impossible de joindre le serveur.'))
    const { field, submit } = renderLogin()

    logInAs(field, submit, '2')

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur.')
    expect(getLoggedUserId()).toBeNull()
  })
})
