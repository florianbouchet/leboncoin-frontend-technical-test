import { useEffect, useRef, type ReactElement } from 'react'
import type { ChatMessage } from '../../api/mappers'
import type { FailedMessage } from '../../hooks/useFailedMessages'
import { formatConversationDate } from '../../utils/formatConversationDate'
import { parisDayKey } from '../../utils/formatLastMessageDate'
import { formatMessageTime } from '../../utils/formatMessageTime'
import styles from './Conversation.module.css'

interface MessageListProps {
  messages: ChatMessage[]
  otherNickname: string
  /** Envois échoués (bonus 2), affichés après les messages : les plus récents. */
  failedMessages?: FailedMessage[]
  onRetry?: (message: FailedMessage) => void
  onDiscard?: (message: FailedMessage) => void
}

type Row =
  | { type: 'day'; key: string; label: string; date: Date }
  | { type: 'message'; key: string; message: ChatMessage; startsSeries: boolean; endsSeries: boolean }

/** Au-delà de ce silence, un nouveau message ouvre une nouvelle série (prénom et heure de nouveau affichés). */
const SERIES_GAP_MS = 5 * 60 * 1000

/** Même série : même auteur, même jour, moins de 5 minutes d'écart. Un message sans date est seul. */
function sameSeries(a: ChatMessage | undefined, b: ChatMessage | undefined): boolean {
  if (!a?.sentAt || !b?.sentAt || a.authorId !== b.authorId) return false
  if (parisDayKey(a.sentAt) !== parisDayKey(b.sentAt)) return false
  return Math.abs(b.sentAt.getTime() - a.sentAt.getTime()) < SERIES_GAP_MS
}

/**
 * Insère un séparateur à chaque changement de jour et repère les séries de messages :
 * prénom au premier message d'une série, heure sous le dernier.
 */
function toRows(messages: ChatMessage[]): Row[] {
  const rows: Row[] = []
  let currentDay: string | null = null

  messages.forEach((message, index) => {
    const day = message.sentAt ? parisDayKey(message.sentAt) : null
    if (day !== null && day !== currentDay && message.sentAt) {
      rows.push({ type: 'day', key: `day-${day}`, label: formatConversationDate(message.sentAt), date: message.sentAt })
      currentDay = day
    }
    rows.push({
      type: 'message',
      key: `message-${message.id}`,
      message,
      startsSeries: !sameSeries(messages[index - 1], message),
      endsSeries: !sameSeries(message, messages[index + 1]),
    })
  })
  return rows
}

export function MessageList({
  messages,
  otherNickname,
  failedMessages = [],
  onRetry,
  onDiscard,
}: MessageListProps): ReactElement {
  const endRef = useRef<HTMLDivElement>(null)

  // Défile jusqu'au dernier message à l'ouverture et à chaque nouveau message.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, failedMessages.length])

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
              <MessageHeading row={row} otherNickname={otherNickname} />
              <p className={styles.bubble}>{row.message.body}</p>
              {row.message.pending ? (
                // Affichage optimiste : le serveur n'a pas encore confirmé.
                <span className={styles.status}>Envoi en cours…</span>
              ) : (
                row.endsSeries &&
                row.message.sentAt && (
                  // Déjà lue dans l'en-tête invisible du message : pas de seconde lecture.
                  <time className={styles.time} dateTime={row.message.sentAt.toISOString()} aria-hidden="true">
                    {formatMessageTime(row.message.sentAt)}
                  </time>
                )
              )}
            </li>
          ),
        )}
        {failedMessages.map((failed) => (
          <li key={`failed-${failed.id}`} className={`${styles.mine} ${styles.failed}`}>
            <span className="visually-hidden">Vous :</span>
            <p className={styles.bubble}>{failed.body}</p>
            <div className={styles.failedStatus}>
              {/* Annoncé tout de suite aux lecteurs d'écran. */}
              <span role="alert">{`Non envoyé. ${failed.reason}`}</span>
              <span className={styles.failedActions}>
                <button type="button" className={styles.failedAction} onClick={() => onRetry?.(failed)}>
                  Réessayer
                </button>
                <button type="button" className={styles.failedAction} onClick={() => onDiscard?.(failed)}>
                  Supprimer
                </button>
              </span>
            </div>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
    </div>
  )
}

/**
 * Début d'un message : prénom visible au premier message d'une série (comme sur le croquis),
 * auteur et heure lus par les lecteurs d'écran sur CHAQUE message (« Vous, 10:53 : … »).
 */
function MessageHeading({
  row,
  otherNickname,
}: {
  row: Extract<Row, { type: 'message' }>
  otherNickname: string
}): ReactElement {
  const { message, startsSeries } = row
  const time = message.sentAt ? formatMessageTime(message.sentAt) : null
  const spokenTime = time ? `, ${time}` : ''

  if (message.isMine) {
    return <span className="visually-hidden">{`Vous${spokenTime} :`}</span>
  }
  if (startsSeries) {
    return (
      <>
        <span className={styles.author}>{otherNickname}</span>
        <span className="visually-hidden">{`${spokenTime} :`}</span>
      </>
    )
  }
  return <span className="visually-hidden">{time ? `${time} :` : ''}</span>
}
