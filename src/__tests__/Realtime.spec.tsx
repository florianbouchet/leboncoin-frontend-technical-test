import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import ConversationPage from '../pages/conversations/[id]'
import { RealtimeUpdates } from '../components/RealtimeUpdates/RealtimeUpdates'
import { request } from '../api/client'
import { getApiBaseUrl } from '../api/config'
import { setNetworkSimulation } from '../api/networkSimulation'
import { POLL_INTERVAL_MS, REALTIME_POLL_INTERVAL_MS } from '../hooks/useMessages'
import type { Conversation } from '../types/conversation'
import type { Message } from '../types/message'
import { renderWithClient } from '../test/renderWithClient'

// Temps réel : l'API prévient le navigateur (SSE) qu'une conversation a changé ; l'appli recharge alors
// ce qui est concerné. L'interrogation régulière reste en secours, ralentie tant que le flux est connecté.

jest.mock('next/router', () => ({
  useRouter: () => ({ query: { id: '3' }, isReady: true, asPath: '/conversations/3', push: jest.fn(), replace: jest.fn() }),
}))
jest.mock('../api/client')
const mockedRequest = jest.mocked(request)

/** EventSource simulé (absent de jsdom) : le test décide quand le flux s'ouvre, parle ou tombe. */
class FakeEventSource {
  static instances: FakeEventSource[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  closed = false
  constructor(public url: string) {
    FakeEventSource.instances.push(this)
  }
  close() {
    this.closed = true
  }
  open() {
    act(() => this.onopen?.(new Event('open')))
  }
  signal(data: unknown) {
    act(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) })))
  }
  fail() {
    act(() => this.onerror?.(new Event('error')))
  }
}
const latestStream = () => FakeEventSource.instances[FakeEventSource.instances.length - 1]

const conversations: Conversation[] = [
  { id: 3, senderId: 4, senderNickname: 'Elodie', recipientId: 1, recipientNickname: 'Thibaut', lastMessageTimestamp: 1625648667 },
  { id: 4, senderId: 1, senderNickname: 'Thibaut', recipientId: 3, recipientNickname: 'Patrick', lastMessageTimestamp: 1625600000 },
]
let messages: Message[]
const countCalls = (path: string) => mockedRequest.mock.calls.filter(([called]) => called === path).length

beforeAll(() => {
  Object.defineProperty(window, 'EventSource', { value: FakeEventSource, writable: true, configurable: true })
  // jsdom n'implémente pas le défilement.
  Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
  FakeEventSource.instances = []
  messages = [{ id: 10, conversationId: 3, authorId: 4, timestamp: 1625648667, body: 'Toujours disponible ?' }]
  mockedRequest.mockReset()
  mockedRequest.mockImplementation((path: string, options?: { method?: string }) => {
    if (options?.method === 'POST') return new Promise(() => {}) // envoi qui ne se termine jamais
    if (path === '/conversations/1') return Promise.resolve(conversations)
    if (path === '/messages/3') return Promise.resolve(messages)
    return Promise.reject(new Error(`Route inattendue : ${path}`))
  })
})

afterEach(() => {
  act(() => setNetworkSimulation('normal'))
  jest.useRealTimers()
})

function renderConversation(options?: { userId?: number | null }) {
  return renderWithClient(
    <>
      <RealtimeUpdates />
      <ConversationPage />
    </>,
    options,
  )
}

describe('temps réel', () => {
  it("ouvre le flux de l'utilisateur connecté", async () => {
    renderConversation()
    await screen.findByText('Toujours disponible ?')

    expect(latestStream().url).toBe(`${getApiBaseUrl()}/events?userId=1`)
  })

  it("n'ouvre aucun flux sans compte connecté", () => {
    renderConversation({ userId: null })

    expect(FakeEventSource.instances).toHaveLength(0)
  })

  it('un message reçu sur la conversation ouverte apparaît aussitôt, sans attendre l’interrogation', async () => {
    renderConversation()
    await screen.findByText('Toujours disponible ?')
    latestStream().open()

    messages = [...messages, { id: 11, conversationId: 3, authorId: 4, timestamp: 1625648700, body: 'Je passe demain.' }]
    latestStream().signal({ conversationId: 3 })

    expect(await screen.findByText('Je passe demain.')).toBeInTheDocument()
  })

  it("un signal sur une autre conversation recharge la liste, sans recharger les messages ouverts", async () => {
    renderConversation()
    await screen.findByText('Toujours disponible ?')
    latestStream().open()
    const listCalls = countCalls('/conversations/1')
    const messageCalls = countCalls('/messages/3')

    latestStream().signal({ conversationId: 4 })

    await waitFor(() => expect(countCalls('/conversations/1')).toBe(listCalls + 1))
    expect(countCalls('/messages/3')).toBe(messageCalls)
  })

  it("pendant un envoi, un signal ne recharge pas les messages (la réponse effacerait l'affichage immédiat)", async () => {
    renderConversation()
    await screen.findByText('Toujours disponible ?')
    latestStream().open()

    fireEvent.change(screen.getByLabelText('Votre message'), { target: { value: 'Oui, demain 10 h' } })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    await screen.findByText('Oui, demain 10 h')
    const messageCalls = countCalls('/messages/3')

    latestStream().signal({ conversationId: 3 })

    await act(() => Promise.resolve())
    expect(countCalls('/messages/3')).toBe(messageCalls)
    expect(screen.getByText('Oui, demain 10 h')).toBeInTheDocument()
  })

  it('une panne simulée (bonus 2) coupe le flux, qui se rouvre au retour à la normale', async () => {
    renderConversation()
    await screen.findByText('Toujours disponible ?')
    const first = latestStream()

    act(() => setNetworkSimulation('unreachable'))
    expect(first.closed).toBe(true)

    act(() => setNetworkSimulation('normal'))
    expect(FakeEventSource.instances).toHaveLength(2)
    expect(latestStream().closed).toBe(false)
  })

  it("navigateur sans EventSource : l'appli fonctionne, avec l'interrogation régulière", async () => {
    const original = window.EventSource
    // @ts-expect-error : on retire EventSource, comme dans un navigateur qui ne le connaît pas.
    delete window.EventSource
    try {
      expect(typeof EventSource).toBe('undefined')
      renderConversation()

      expect(await screen.findByText('Toujours disponible ?')).toBeInTheDocument()
      expect(FakeEventSource.instances).toHaveLength(0)
    } finally {
      Object.defineProperty(window, 'EventSource', { value: original, writable: true, configurable: true })
    }
  })

  it('ferme le flux en quittant l’appli', async () => {
    const { unmount } = renderConversation()
    await screen.findByText('Toujours disponible ?')

    unmount()

    expect(latestStream().closed).toBe(true)
  })

  it(`flux connecté : interrogation ralentie à ${REALTIME_POLL_INTERVAL_MS / 1000} s ; flux coupé : retour à ${POLL_INTERVAL_MS / 1000} s`, async () => {
    jest.useFakeTimers()
    renderConversation()
    await screen.findByText('Toujours disponible ?')
    latestStream().open()
    const connected = countCalls('/messages/3')

    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS + 100))
    expect(countCalls('/messages/3')).toBe(connected)
    await act(() => jest.advanceTimersByTimeAsync(REALTIME_POLL_INTERVAL_MS - POLL_INTERVAL_MS))
    expect(countCalls('/messages/3')).toBe(connected + 1)

    latestStream().fail()
    const disconnected = countCalls('/messages/3')
    await act(() => jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS + 100))
    expect(countCalls('/messages/3')).toBeGreaterThan(disconnected)
  })
})
