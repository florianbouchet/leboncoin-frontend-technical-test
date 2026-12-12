import type { GetServerSidePropsContext, GetServerSidePropsResult } from 'next'
import { dehydrate, QueryClient, type DehydratedState } from '@tanstack/react-query'
import { getConversations } from '../api/conversations'
import { getMessages } from '../api/messages'
import { getUser } from '../api/users'
import { queryKeys } from '../hooks/queryKeys'
import { parseConversationId } from '../utils/parseConversationId'
import { loginUrl, parseUserId, SESSION_COOKIE } from '../utils/session'
import { serializeDates } from './serializeDates'

/** Au-delà, la page part sans les données : le navigateur les chargera lui-même (squelette, erreur). */
export const SSR_PREFETCH_TIMEOUT_MS = 3_000

export interface ServerPageProps {
  /** Compte lu dans le cookie : le serveur et le navigateur partent de la même valeur (pas d'écart d'hydratation). */
  initialUserId: number
  dehydratedState?: DehydratedState
}

type Prefetch = (queryClient: QueryClient, userId: number) => Promise<unknown>

/**
 * Socle des pages rendues côté serveur : session lue dans le cookie, données préchargées dans un
 * QueryClient propre à cette requête, puis transmises au navigateur (HydrationBoundary dans _app).
 */
async function withPrefetch(
  context: GetServerSidePropsContext,
  prefetch: Prefetch,
): Promise<GetServerSidePropsResult<ServerPageProps>> {
  const userId = parseUserId(context.req.cookies[SESSION_COOKIE])
  // Le middleware redirige déjà ; filet de sécurité si la page est appelée sans lui.
  if (userId === null) {
    return { redirect: { destination: loginUrl(context.resolvedUrl), permanent: false } }
  }

  // Navigation dans l'appli (Next demande les props en JSON) : le cache du navigateur a déjà les
  // données, ou les chargera ; attendre l'API ici ralentirait chaque clic.
  if (context.req.headers['x-nextjs-data']) return { props: { initialUserId: userId } }

  // Une seule tentative : une API en panne ne doit pas retarder la page.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SSR_PREFETCH_TIMEOUT_MS)
  })

  await Promise.race([prefetch(queryClient, userId).catch(() => undefined), timeout])
  clearTimeout(timer)

  // Seules les requêtes réussies partent (comportement par défaut de dehydrate).
  const dehydratedState = dehydrate(queryClient, { serializeData: serializeDates })
  // Requêtes encore en cours (API lente) : abandonnées, la page n'en a plus besoin.
  void queryClient.cancelQueries()

  return { props: { initialUserId: userId, dehydratedState } }
}

function prefetchConversations(queryClient: QueryClient, userId: number) {
  return queryClient.prefetchQuery({
    queryKey: queryKeys.conversations(userId),
    queryFn: ({ signal }) => getConversations(userId, signal),
  })
}

function prefetchCurrentUser(queryClient: QueryClient, userId: number) {
  return queryClient.prefetchQuery({
    queryKey: queryKeys.user(userId),
    queryFn: ({ signal }) => getUser(userId, signal),
  })
}

/** Liste des conversations, et le compte connecté (pseudo de l'en-tête). */
export function getConversationsPageProps(context: GetServerSidePropsContext) {
  return withPrefetch(context, (queryClient, userId) =>
    Promise.all([prefetchConversations(queryClient, userId), prefetchCurrentUser(queryClient, userId)]),
  )
}

/** Une conversation : sa place dans ma liste, puis ses messages, seulement si elle est bien la mienne. */
export function getConversationPageProps(context: GetServerSidePropsContext) {
  const conversationId = parseConversationId(context.params?.id)

  return withPrefetch(context, (queryClient, userId) =>
    Promise.all([
      prefetchCurrentUser(queryClient, userId),
      prefetchConversations(queryClient, userId).then(() => {
        const mine = queryClient
          .getQueryData<Awaited<ReturnType<typeof getConversations>>>(queryKeys.conversations(userId))
          ?.some(({ id }) => id === conversationId)
        // Sinon, les messages d'une conversation d'autrui finiraient dans le HTML envoyé.
        if (conversationId === null || !mine) return undefined
        return queryClient.prefetchQuery({
          queryKey: queryKeys.messages(conversationId),
          queryFn: ({ signal }) => getMessages(conversationId, userId, signal),
        })
      }),
    ]),
  )
}
