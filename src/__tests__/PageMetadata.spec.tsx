import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { ReactNode } from 'react'
import type { AppProps } from 'next/app'
import { render } from '@testing-library/react'
import App from '../pages/_app'
import Home from '../pages'
import ConversationPage from '../pages/conversations/[id]'
import NewConversationPage from '../pages/conversations/nouvelle'
import LoginPage from '../pages/connexion'
import { request } from '../api/client'
import { renderWithClient } from '../test/renderWithClient'

// next/head n'écrit dans <head> qu'au sein de Next.js : ici, son contenu est rendu sur place pour être vérifié.
jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

let mockPathname = '/'
jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: mockPathname,
    asPath: '/',
    query: { id: '1' },
    isReady: true,
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  }),
}))
jest.mock('../api/client')
jest.mocked(request).mockImplementation(() => new Promise(() => {}))

// React 19 place lui-même <meta>, <title> et <link> dans le <head> du document : on les y cherche.
const description = () => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''

describe('métadonnées des pages', () => {
  it.each([
    ['liste', <Home key="liste" />],
    ['conversation', <ConversationPage key="conversation" />],
    ['nouvelle conversation', <NewConversationPage key="nouvelle" />],
    ['connexion', <LoginPage key="connexion" />],
  ])('la page %s a une meta description', (_name, page) => {
    renderWithClient(page)

    expect(description().length).toBeGreaterThan(10)
  })
})

describe('icône et mention du site', () => {
  function renderApp(pathname: string) {
    mockPathname = pathname
    return render(<App Component={() => <main><h1>Page</h1></main>} pageProps={{}} router={{} as AppProps['router']} />)
  }

  it("déclare l'icône du site, et le fichier existe (plus de 404 sur /favicon.ico)", () => {
    renderApp('/')

    expect(document.querySelector('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg')
    expect(existsSync(join(process.cwd(), 'public', 'favicon.svg'))).toBe(true)
  })

  it('précise que la démo est personnelle et non affiliée à leboncoin', () => {
    const { getByRole } = renderApp('/')

    expect(getByRole('contentinfo')).toHaveTextContent(/démo personnelle/i)
    expect(getByRole('contentinfo')).toHaveTextContent(/non affiliée à leboncoin/i)
  })

  it("n'ajoute pas la mention sur la conversation, qui occupe tout l'écran", () => {
    const { queryByRole } = renderApp('/conversations/[id]')

    expect(queryByRole('contentinfo')).not.toBeInTheDocument()
  })
})
