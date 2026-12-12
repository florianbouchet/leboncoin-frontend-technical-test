// Temps réel (SSE, Server-Sent Events) : GET /events?userId=… garde la connexion ouverte, et l'API y écrit
// un signal « la conversation N a changé » quand un message ou une conversation est créé, pour ses deux
// participants seulement. Le signal ne contient aucun contenu : le navigateur recharge ce qui le concerne
// par les routes habituelles, l'API reste la seule source de vérité.
//
// Limite connue : comme authorId à l'envoi, userId est déclaré par le client. Le jeton des utilisateurs
// (en-tête Authorization) règlerait les deux.

/** Signe de vie : les proxys coupent une connexion restée muette trop longtemps. */
const HEARTBEAT_MS = 25_000

/** Flux ouverts, par utilisateur (plusieurs onglets possibles). */
const subscribers = new Map()

function toId(value) {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function subscribe(req, res) {
  const userId = toId(req.query?.userId)
  if (userId === null) {
    res.status(400).json({ error: 'userId doit être un entier strictement positif.' })
    return
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    // no-transform : la compression de json-server garderait les signaux en mémoire au lieu de les envoyer.
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Proxys de type nginx : ne pas mettre la réponse en tampon.
    'X-Accel-Buffering': 'no',
  })
  // Délai de reconnexion d'EventSource si la connexion tombe.
  res.write('retry: 3000\n\n')

  if (!subscribers.has(userId)) subscribers.set(userId, new Set())
  subscribers.get(userId).add(res)
  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS)

  req.on('close', () => {
    clearInterval(heartbeat)
    const flows = subscribers.get(userId)
    flows?.delete(res)
    if (flows?.size === 0) subscribers.delete(userId)
  })
}

/** Prévient les deux participants d'une conversation qu'elle a changé. */
function notifyConversation(db, conversationId) {
  const conversation = db.getState().conversations?.find(({ id }) => id === conversationId)
  if (!conversation) return
  const data = `data: ${JSON.stringify({ conversationId })}\n\n`
  for (const userId of new Set([conversation.senderId, conversation.recipientId])) {
    subscribers.get(userId)?.forEach((res) => res.write(data))
  }
}

/** POST /messages/:id (réécrit en /messages?conversationId=…) : json-server crée le message, on prévient ensuite. */
function watchMessageCreation(req, res) {
  const conversationId = toId(String(req.body?.conversationId ?? req.query?.conversationId ?? ''))
  res.on('finish', () => {
    if (res.statusCode === 201 && conversationId !== null) notifyConversation(req.app.db, conversationId)
  })
}

module.exports = { HEARTBEAT_MS, subscribe, notifyConversation, watchMessageCreation }
