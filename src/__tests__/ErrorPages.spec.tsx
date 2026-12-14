import type { ReactElement, ReactNode } from 'react'
import type { AppProps } from 'next/app'
import { fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import App from '../pages/_app'
import NotFoundPage from '../pages/404'
import ServerErrorPage from '../pages/500'
import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary'
import { request } from '../api/client'

// next/head n'écrit dans <head> qu'au sein de Next.js : ici, son contenu est rendu sur place.
jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    asPath: '/',
    query: {},
    isReady: true,
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  }),
}))
jest.mock('../api/client')
jest.mocked(request).mockImplementation(() => new Promise(() => {}))

function Broken(): ReactElement {
  throw new Error('rendu impossible')
}

const description = () => document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''

// React signale lui-même dans la console chaque erreur attrapée : on la fait taire, et on la vérifie.
let consoleError: jest.SpyInstance
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => consoleError.mockRestore())

describe("filet en cas d'erreur de rendu", () => {
  it('affiche ses enfants quand tout va bien', () => {
    render(
      <ErrorBoundary resetKey="/">
        <p>Contenu</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('Contenu')).toBeInTheDocument()
  })

  it("remplace un composant qui plante par un écran d'erreur, au lieu d'une page blanche", () => {
    render(
      <ErrorBoundary resetKey="/">
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Une erreur inattendue est survenue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour aux conversations' })).toHaveAttribute('href', '/')
  })

  it('propose de recharger la page', () => {
    const onReload = jest.fn()
    render(
      <ErrorBoundary resetKey="/" onReload={onReload}>
        <Broken />
      </ErrorBoundary>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Recharger la page' }))

    expect(onReload).toHaveBeenCalledTimes(1)
  })

  it("garde une trace de l'erreur (point de branchement d'un outil de suivi)", () => {
    render(
      <ErrorBoundary resetKey="/">
        <Broken />
      </ErrorBoundary>,
    )

    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('Erreur de rendu'),
      expect.objectContaining({ message: 'rendu impossible' }),
      expect.anything(),
    )
  })

  it("se réinitialise quand on change de page : l'erreur d'une page ne bloque pas les autres", () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/conversations/1">
        <Broken />
      </ErrorBoundary>,
    )

    rerender(
      <ErrorBoundary resetKey="/">
        <p>Liste</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('Liste')).toBeInTheDocument()
  })

  it("dans l'appli, le lien d'évitement et la mention restent affichés autour de l'écran d'erreur", () => {
    render(<App Component={Broken} pageProps={{}} router={{} as AppProps['router']} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Une erreur inattendue est survenue' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toBeInTheDocument()
    expect(screen.getByText(/non affiliée à leboncoin/)).toBeInTheDocument()
  })
})

describe("pages d'erreur en français", () => {
  it('404 : page introuvable, avec un retour aux conversations', () => {
    render(<NotFoundPage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour aux conversations' })).toHaveAttribute('href', '/')
    expect(document.title).toBe('Page introuvable - leboncoin')
    expect(description().length).toBeGreaterThan(10)
  })

  it('500 : erreur du serveur, avec un retour aux conversations', () => {
    render(<ServerErrorPage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Erreur du serveur' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour aux conversations' })).toHaveAttribute('href', '/')
    expect(document.title).toBe('Erreur du serveur - leboncoin')
    expect(description().length).toBeGreaterThan(10)
  })

  it.each([
    ['404', <NotFoundPage key="404" />],
    ['500', <ServerErrorPage key="500" />],
    [
      'erreur de rendu',
      <ErrorBoundary key="boundary" resetKey="/">
        <Broken />
      </ErrorBoundary>,
    ],
  ])("l'écran %s respecte les règles axe", async (_name, screenElement) => {
    const { container } = render(screenElement)

    expect(await axe(container)).toHaveNoViolations()
  })
})
