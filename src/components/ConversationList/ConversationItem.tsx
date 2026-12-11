import type { ReactElement } from 'react'
import Link from 'next/link'
import type { ConversationSummary } from '../../api/mappers'
import { formatConversationDate } from '../../utils/formatConversationDate'
import { Avatar } from '../Avatar/Avatar'
import styles from './ConversationList.module.css'

interface ConversationItemProps {
  conversation: ConversationSummary
}

export function ConversationItem({ conversation }: ConversationItemProps): ReactElement {
  const { id, otherUser, lastMessageAt } = conversation

  return (
    <Link href={`/conversations/${id}`} className={styles.card}>
      <Avatar userId={otherUser.id} name={otherUser.nickname} />
      <span className={styles.text}>
        <span className={styles.name}>{otherUser.nickname}</span>
        {/* Date invalide ou absente : on n'affiche rien plutôt que « Invalid Date ». */}
        {lastMessageAt && (
          <time className={styles.date} dateTime={lastMessageAt.toISOString()}>
            {formatConversationDate(lastMessageAt)}
          </time>
        )}
      </span>
    </Link>
  )
}
