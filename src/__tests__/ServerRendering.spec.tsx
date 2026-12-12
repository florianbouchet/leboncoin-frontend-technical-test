import { act } from '@testing-library/react'
import type { GetServerSidePropsContext } from 'next'
import type { AppProps } from 'next/app'
// Version Node, celle qu'utilise Next côté serveur (la version navigateur exige MessageChannel, absent de jsdom).
import { renderToString } from 'react-dom/server.node'
import { hydrateRoot } from 'react-dom/client'
import App from '../pages/_app'
import Home, { getServerSideProps as getHomeProps } from '../pages'
import ConversationPage, { getServerSideProps as getConversationProps } from '../pages/conversations/[id]'
import { request } from '../api/client'
import { ApiError, messageForStatus } from '../api/errors'
import { SSR_PREFETCH_TIMEOUT_MS } from '../lib/serverPrefetch'
import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import type { User } from '../types/user'
import { logIn, logOut } from '../utils/session'

// Rendu côté serveur (getServerSideProps) : le serveur lit le cookie, précharge les données,
// et la page arrive déjà remplie. Le navigateur reprend ensuite sans refaire les requêtes.

let mockRouter = { pathname: '/', asPath: '/', query: {} as Record<string, string> }
jest.mock('next/router', () => ({
  useRouter: () => ({
    ...mockRouter,
    isReady: true,
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  }),
}))

jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

const conversations: Conversation[] = [
  { id: 1, senderId: 1, senderNickname: 'Thibaut', recipientId: 2, recipientNickname: 'Jeremie', lastMessageTimestamp: 1625648667 },
  { id: 2, senderId: 1, senderNickname: 'Thibaut', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: 1620284667 },
]
const messages: Message[] = [
  { id: 1, conversationId: 1, authorId: 1, timestamp: 1625637849, body: 'Bonjour, toujours disponible ?' },
  { id: 3, conversationId: 1, authorId: 2, timestamp: 1625648667, body: 'Oui, passez quand vous voulez.' },
]
const thibaut: User[] = [{ id: 1, nickname: 'Thibaut', token: 'xxxx' }]

/** Répond comme json-server. */
function apiUp(path: string): Promise<unknown> {
  if (path === '/conversations/1') return Promise.resolve(conversations)
  if (path === '/messages/1') return Promise.resolve(messages)
  if (path === '/user/1') return Promise.resolve(thibaut)
  return Promise.reject(new Error(`Route inattendue : ${path}`))
}

const calledPaths = () => mockedRequest.mock.calls.map(([path]) => path)

/** Contexte minimal d'une requête Next (premier chargement, cookie de session présent par défaut). */
function context({
  url = '/',
  cookie = '1',
  params,
  headers = {},
}: {
  url?: string
  cookie?: string | null
  params?: Record<string, string>
  headers?: Record<string, string>
} = {}): GetServerSidePropsContext {
  return {
    req: { url, headers, cookies: cookie === null ? {} : { lbc_user_id: cookie } },
    res: {},
    params,
    query: params ?? {},
    resolvedUrl: url,
  } as unknown as GetServerSidePropsContext
}

type PageProps = Record<string, unknown>

async function propsOf(result: Promise<unknown>): Promise<PageProps> {
  const resolved = (await result) as { props?: PageProps | Promise<PageProps> }
  expect(resolved).toHaveProperty('props')
  return resolved.props as PageProps
}

const dehydratedKeys = (props: PageProps) =>
  ((props.dehydratedState as { queries: Array<{ queryKey: unknown }> } | undefined)?.queries ?? []).map(
    ({ queryKey }) => queryKey,
  )

/** Ce que Next envoie réellement au navigateur : les props passent par JSON. */
const overTheWire = (props: PageProps): PageProps => JSON.parse(JSON.stringify(props))

function app(Component: AppProps['Component'], pageProps: PageProps) {
  return <App Component={Component} pageProps={pageProps} router={{} as AppProps['router']} />
}

beforeAll(() => {
  // jsdom n'implémente pas le défilement.
  Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
  mockedRequest.mockReset()
  mockedRequest.mockImplementation(apiUp)
  mockRouter = { pathname: '/', asPath: '/', query: {} }
  logOut()
})

describe('getServerSideProps de la liste des conversations', () => {
  it('précharge les conversations et le compte connecté, lus depuis le cookie', async () => {
    const props = await propsOf(getHomeProps(context()))

    expect(props.initialUserId).toBe(1)
    expect(dehydratedKeys(props)).toEqual(expect.arrayContaining([['conversations', 1], ['users', 1]]))
  })

  it('renvoie des props sérialisables en JSON (exigence de Next), dates comprises', async () => {
    const props = await propsOf(getHomeProps(context()))

    expect(overTheWire(props)).toStrictEqual(props)
  })

  it('sans session, redirige vers la connexion (filet de sécurité derrière le middleware)', async () => {
    const result = await getHomeProps(context({ cookie: null }))

    expect(result).toEqual({ redirect: { destination: '/connexion', permanent: false } })
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it("API en panne : la page part quand même, sans données, une seule tentative (le navigateur prendra le relais)", async () => {
    mockedRequest.mockImplementation(() => Promise.reject(new ApiError('http', messageForStatus(500), 500)))

    const props = await propsOf(getHomeProps(context()))

    expect(props.initialUserId).toBe(1)
    expect(dehydratedKeys(props)).toEqual([])
    expect(calledPaths().filter((path) => path === '/conversations/1')).toHaveLength(1)
  })

  it(`API trop lente : la page part au bout de ${SSR_PREFETCH_TIMEOUT_MS} ms, sans l'attendre`, async () => {
    jest.useFakeTimers()
    try {
      mockedRequest.mockImplementation(() => new Promise(() => {}))

      const result = getHomeProps(context())
      await jest.advanceTimersByTimeAsync(SSR_PREFETCH_TIMEOUT_MS)
      const props = await propsOf(result)

      expect(dehydratedKeys(props)).toEqual([])
    } finally {
      jest.useRealTimers()
    }
  })

  it("navigation dans l'appli : aucun appel à l'API, le cache du navigateur suffit", async () => {
    const props = await propsOf(getHomeProps(context({ headers: { 'x-nextjs-data': '1' } })))

    expect(props.initialUserId).toBe(1)
    expect(mockedRequest).not.toHaveBeenCalled()
  })
})

describe('getServerSideProps de la conversation', () => {
  it('précharge la conversation et ses messages', async () => {
    const props = await propsOf(getConversationProps(context({ url: '/conversations/1', params: { id: '1' } })))

    expect(dehydratedKeys(props)).toEqual(
      expect.arrayContaining([['conversations', 1], ['messages', 1], ['users', 1]]),
    )
  })

  it("ne précharge pas les messages d'une conversation qui n'est pas la mienne (rien ne fuit dans le HTML)", async () => {
    const props = await propsOf(getConversationProps(context({ url: '/conversations/99', params: { id: '99' } })))

    expect(calledPaths()).not.toContain('/messages/99')
    expect(dehydratedKeys(props)).not.toContainEqual(['messages', 99])
  })

  it("ne demande aucun message si l'id de l'URL n'est pas un nombre", async () => {
    await propsOf(getConversationProps(context({ url: '/conversations/abc', params: { id: 'abc' } })))

    expect(calledPaths().some((path) => path.startsWith('/messages/'))).toBe(false)
  })

  it('sans session, redirige vers la connexion en gardant la page demandée', async () => {
    const result = await getConversationProps(context({ url: '/conversations/1', params: { id: '1' }, cookie: null }))

    expect(result).toEqual({
      redirect: { destination: '/connexion?next=%2Fconversations%2F1', permanent: false },
    })
  })
})

describe('HTML rendu par le serveur', () => {
  it('liste : le HTML contient déjà les conversations et le compte connecté, sans squelette', async () => {
    const props = overTheWire(await propsOf(getHomeProps(context())))

    const html = renderToString(app(Home, props))

    expect(html).toContain('Jeremie')
    expect(html).toContain('Patrick')
    expect(html).toContain('Thibaut')
    expect(html).not.toContain('Chargement des conversations')
  })

  it('conversation : le HTML contient déjà l’en-tête et les messages', async () => {
    mockRouter = { pathname: '/conversations/[id]', asPath: '/conversations/1', query: { id: '1' } }
    const props = overTheWire(await propsOf(getConversationProps(context({ url: '/conversations/1', params: { id: '1' } }))))

    const html = renderToString(app(ConversationPage, props))

    expect(html).toContain('Jeremie - Vous')
    expect(html).toContain('Bonjour, toujours disponible ?')
    expect(html).toContain('Oui, passez quand vous voulez.')
    expect(html).not.toContain('Chargement de la conversation')
  })

  it("le navigateur reprend la page sans écart d'hydratation ni nouvelle requête", async () => {
    mockRouter = { pathname: '/conversations/[id]', asPath: '/conversations/1', query: { id: '1' } }
    const props = overTheWire(await propsOf(getConversationProps(context({ url: '/conversations/1', params: { id: '1' } }))))
    const html = renderToString(app(ConversationPage, props))

    // Côté navigateur : même cookie, mêmes props.
    logIn(1)
    mockedRequest.mockClear()
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)

    let root: ReturnType<typeof hydrateRoot> | undefined
    try {
      await act(async () => {
        root = hydrateRoot(container, app(ConversationPage, props))
      })

      expect(consoleError).not.toHaveBeenCalled()
      expect(container).toHaveTextContent('Oui, passez quand vous voulez.')
      expect(mockedRequest).not.toHaveBeenCalled()
    } finally {
      act(() => root?.unmount())
      container.remove()
      consoleError.mockRestore()
    }
  })
})
