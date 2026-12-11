import { act, render, screen } from '@testing-library/react'
import type { AppProps } from 'next/app'
import App from '../pages/_app'
import { request } from '../api/client'
import { logIn, logOut } from '../utils/session'

// Mise en page commune (_app) : lien d'évitement et focus au changement de page.
const routeHandlers: Record<string, () => void> = {}
jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    asPath: '/',
    query: {},
    isReady: true,
    push: jest.fn(),
    replace: jest.fn(),
    events: {
      on: (event: string, handler: () => void) => {
        routeHandlers[event] = handler
      },
      off: jest.fn(),
    },
  }),
}))

jest.mock('../api/client')
jest.mocked(request).mockResolvedValue([{ id: 1, nickname: 'Thibaut', token: 'x' }])

function FakePage() {
  return (
    <main>
      <h1>Titre de la page</h1>
      <button type="button">Action</button>
    </main>
  )
}

function renderApp() {
  return render(<App Component={FakePage} pageProps={{}} router={{} as AppProps['router']} />)
}

beforeEach(() => logIn(1))
afterEach(() => logOut())

describe('mise en page commune', () => {
  it("commence par un lien d'évitement vers le contenu, qui contient la page", () => {
    renderApp()

    const links = screen.getAllByRole('link')
    expect(links[0]).toHaveTextContent(/aller au contenu/i)
    expect(links[0]).toHaveAttribute('href', '#contenu')
    expect(document.getElementById('contenu')).toContainElement(screen.getByRole('heading', { level: 1 }))
  })

  it('ne déplace pas le focus au premier chargement (Tab part du lien d’évitement)', () => {
    renderApp()

    expect(document.body).toHaveFocus()
  })

  it('place le focus sur le titre de la nouvelle page après une navigation', () => {
    renderApp()

    act(() => routeHandlers.routeChangeComplete())

    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })
})
