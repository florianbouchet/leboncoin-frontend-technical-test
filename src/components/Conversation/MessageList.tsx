import { useEffect, useRef, type ReactElement } from 'react'
import type { ChatMessage } from '../../api/mappers'
import { formatConversationDate } from '../../utils/formatConversationDate'
import { parisDayKey } from '../../utils/formatLastMessageDate'
import styles from './Conversation.module.css'

interface MessageListProps {
  messages: ChatMessage[]
  otherNickname: string
}

type Row =
  | { type: 'day'; key: string; label: string; date: Date }
  | { type: 'message'; key: string; message: ChatMessage; showAuthor: boolean }

/** Insère un séparateur à chaque changement de jour et décide où afficher le prénom. */
function toRows(messages: ChatMessage[]): Row[] {
  const rows: Row[] = []
  let currentDay: string | null = null
  let previous: ChatMessage | null = null

  for (const message of messages) {
    const day = message.sentAt ? parisDayKey(message.sentAt) : null
    const newDay = day !== null && day !== currentDay
    if (newDay && message.sentAt) {
      rows.push({ type: 'day', key: `day-${day}`, label: formatConversationDate(message.sentAt), date: message.sentAt })
      currentDay = day
    }
    // Prénom au premier message d'une série (nouvel auteur ou nouveau jour), comme sur le croquis.
    const showAuthor = !message.isMine && (newDay || previous === null || previous.authorId !== message.authorId)
    rows.push({ type: 'message', key: `message-${message.id}`, message, showAuthor })
    previous = message
  }
  return rows
}

export function MessageList({ messages, otherNickname }: MessageListProps): ReactElement {
  const endRef = useRef<HTMLDivElement>(null)

  // Défile jusqu'au dernier message à l'ouverture et à chaque nouveau message.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  return (
    // role="log" : les messages ajoutés sont annoncés poliment par les lecteurs d'écran.
    <div role="log" aria-label="Messages" className={styles.log}>
      <ol className={styles.messages}>
        {toRows(messages).map((row) =>
          row.type === 'day' ? (
            <li key={row.key} className={styles.day}>
              <time dateTime={row.date.toISOString()}>{row.label}</time>
            </li>
          ) : (
            <li
              key={row.key}
              className={[row.message.isMine ? styles.mine : styles.theirs, row.message.pending && styles.pending]
                .filter(Boolean)
                .join(' ')}
            >
              {row.message.isMine ? (
                <span className="visually-hidden">Vous</span>
              ) : (
                row.showAuthor && <span className={styles.author}>{otherNickname}</span>
              )}
              <p className={styles.bubble}>{row.message.body}</p>
              {/* Affichage optimiste : le serveur n'a pas encore confirmé. */}
              {row.message.pending && <span className={styles.status}>Envoi en cours…</span>}
            </li>
          ),
        )}
      </ol>
      <div ref={endRef} />
    </div>
  )
}
