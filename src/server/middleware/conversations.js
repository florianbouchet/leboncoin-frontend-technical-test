// Need this middleware to catch some requests
// and return both conversations where userId is sender or recipient
//
// Modifications (test technique) :
// - lecture de la base À JOUR (req.app.db, fournie par json-server) au lieu d'une copie de db.json
//   chargée une seule fois au démarrage : une conversation créée apparaît sans redémarrer le serveur ;
// - lastMessageTimestamp calculé à partir des messages (le plus récent), null si la conversation
//   n'en contient aucun : la valeur stockée pouvait annoncer un « dernier message » inexistant.
module.exports = (req, res, next) => {
  if (/conversations/.test(req.url) && req.method === 'GET') {
    const userId = req.query?.senderId
    const { conversations = [], messages = [] } = req.app.db.getState()

    const result = conversations
      .filter(conv => conv.senderId == userId || conv.recipientId == userId)
      .map(conv => {
        const timestamps = messages
          .filter(message => message.conversationId === conv.id)
          .map(message => message.timestamp)
        // Copie : la base elle-même n'est pas modifiée.
        return { ...conv, lastMessageTimestamp: timestamps.length > 0 ? Math.max(...timestamps) : null }
      })

    res.status(200).json(result)
    return
  }

  next()
}
