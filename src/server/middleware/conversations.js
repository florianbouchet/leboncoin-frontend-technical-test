// Need this middleware to catch some requests
// and return both conversations where userId is sender or recipient
//
// Modifications (test technique) :
// - lecture de la base À JOUR (req.app.db, fournie par json-server) au lieu d'une copie de db.json
//   chargée une seule fois au démarrage : une conversation créée apparaît sans redémarrer le serveur ;
// - lastMessageTimestamp calculé à partir des messages (le plus récent), null si la conversation
//   n'en contient aucun : la valeur stockée pouvait annoncer un « dernier message » inexistant ;
// - création par la route documentée POST /conversations/:userId (body : { recipientId }) : sans ce
//   middleware, la réécriture de routes.json perdait l'expéditeur, et rien n'était vérifié ;
// - temps réel : flux GET /events et signal aux participants à chaque création (voir events.js).

const { notifyConversation, subscribe, watchMessageCreation } = require('./events')

/** Ajoute la date du message le plus récent (null si aucun), sur une copie. */
function withLastMessage(conversation, messages) {
  const timestamps = messages
    .filter(message => message.conversationId === conversation.id)
    .map(message => message.timestamp)
  return { ...conversation, lastMessageTimestamp: timestamps.length > 0 ? Math.max(...timestamps) : null }
}

/** Entier strictement positif, sinon null (« 3 » accepté : l'id de l'URL est une chaîne). */
function toId(value) {
  const id = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return Number.isInteger(id) && id > 0 ? id : null
}

function listConversations(req, res) {
  const userId = req.query?.senderId
  const { conversations = [], messages = [] } = req.app.db.getState()

  const result = conversations
    .filter(conv => conv.senderId == userId || conv.recipientId == userId)
    .map(conv => withLastMessage(conv, messages))

  res.status(200).json(result)
}

function createConversation(req, res) {
  const db = req.app.db
  const senderId = toId(req.query.senderId)
  const recipientId = toId(req.body?.recipientId)

  if (senderId === null || recipientId === null) {
    res.status(400).json({ error: 'recipientId doit être un entier strictement positif.' })
    return
  }
  if (senderId === recipientId) {
    res.status(400).json({ error: 'Impossible de créer une conversation avec soi-même.' })
    return
  }

  const { users = [], conversations = [], messages = [] } = db.getState()
  const sender = users.find(user => user.id === senderId)
  const recipient = users.find(user => user.id === recipientId)
  if (!sender || !recipient) {
    res.status(404).json({ error: 'Compte introuvable.' })
    return
  }

  // Une seule conversation par paire, quel que soit celui qui l'a ouverte.
  const existing = conversations.find(
    conv =>
      (conv.senderId === senderId && conv.recipientId === recipientId) ||
      (conv.senderId === recipientId && conv.recipientId === senderId)
  )
  if (existing) {
    res.status(200).json(withLastMessage(existing, messages))
    return
  }

  // insert() attribue l'id suivant, comme le ferait json-server. La conversation est lue avec value() :
  // sur le vrai serveur, l'écriture du fichier est asynchrone et write() renvoie une promesse, pas l'objet.
  const created = db
    .get('conversations')
    .insert({
      senderId,
      senderNickname: sender.nickname,
      recipientId,
      recipientNickname: recipient.nickname,
      lastMessageTimestamp: null,
    })
    .value()
  db.write()

  res.status(201).json(created)
  notifyConversation(db, created.id)
}

module.exports = (req, res, next) => {
  if (/^\/events(\?|$)/.test(req.url) && req.method === 'GET') {
    subscribe(req, res)
    return
  }

  if (/^\/messages(\?|$)/.test(req.url) && req.method === 'POST') {
    watchMessageCreation(req, res)
    next()
    return
  }

  if (/conversations/.test(req.url) && req.method === 'GET') {
    listConversations(req, res)
    return
  }

  // /conversations/:userId réécrit en /conversations?senderId=… : la création avec expéditeur.
  if (/^\/conversations\?/.test(req.url) && req.method === 'POST' && req.query?.senderId !== undefined) {
    createConversation(req, res)
    return
  }

  next()
}
