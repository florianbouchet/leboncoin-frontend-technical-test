import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactElement } from 'react'
import { ApiError } from '../../api/errors'
import { MAX_MESSAGE_LENGTH } from '../../api/messages'
import { useSendMessage } from '../../hooks/useSendMessage'
import styles from './Conversation.module.css'

/** Le compteur n'apparaît qu'à l'approche de la limite. */
const COUNTER_THRESHOLD = 900
/** Hauteur maximale de la zone de saisie (~5 lignes) avant qu'elle ne défile. */
const MAX_HEIGHT_PX = 140

interface MessageComposerProps {
  conversationId: number
}

export function MessageComposer({ conversationId }: MessageComposerProps): ReactElement {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { mutateAsync } = useSendMessage(conversationId)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  // Valeur à jour lue après un envoi asynchrone (la variable `value` du rendu serait périmée).
  const valueRef = useRef(value)
  valueRef.current = value
  const counterId = useId()

  const length = value.trim().length
  const tooLong = length > MAX_MESSAGE_LENGTH
  const canSend = length > 0 && !tooLong

  // La zone grandit avec le texte, jusqu'à MAX_HEIGHT_PX.
  useEffect(() => {
    const field = fieldRef.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, MAX_HEIGHT_PX)}px`
  }, [value])

  async function send() {
    if (!canSend) return
    const body = value
    // Champ vidé tout de suite : un double clic ou une double Entrée trouve un champ vide et ne fait rien.
    setValue('')
    setError(null)

    try {
      // mutateAsync plutôt que mutate : chaque envoi reçoit SA propre erreur, même s'il y en a plusieurs en cours.
      await mutateAsync(body)
    } catch (caught) {
      const reason = caught instanceof ApiError ? caught.message : 'Une erreur inattendue est survenue.'
      if (valueRef.current === '') {
        setValue(body)
        setError(`Message non envoyé. ${reason}`)
      } else {
        // L'utilisateur a déjà commencé un autre message : on ne l'écrase pas, on rappelle le texte perdu.
        setError(`Message non envoyé : « ${body.trim()} ». ${reason}`)
      }
      fieldRef.current?.focus()
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void send()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Entrée envoie ; Maj+Entrée passe à la ligne ; pas d'envoi pendant une saisie IME (accents composés, japonais…).
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send()
    }
  }

  return (
    <form className={styles.composer} onSubmit={handleSubmit}>
      {error && (
        <p role="alert" className={styles.sendError}>
          {error}
        </p>
      )}

      <div className={styles.composerRow}>
        <label htmlFor={`${counterId}-field`} className="visually-hidden">
          Votre message
        </label>
        <textarea
          id={`${counterId}-field`}
          ref={fieldRef}
          className={styles.field}
          rows={1}
          placeholder="Envoyer un message"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-invalid={tooLong}
          aria-describedby={length >= COUNTER_THRESHOLD ? counterId : undefined}
        />
        <button type="submit" className={styles.send} disabled={!canSend} aria-label="Envoyer">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M2 21 23 12 2 3v7l15 2-15 2z" />
          </svg>
        </button>
      </div>

      {length >= COUNTER_THRESHOLD && (
        <p id={counterId} className={tooLong ? `${styles.counter} ${styles.counterOver}` : styles.counter}>
          {`${length} / ${MAX_MESSAGE_LENGTH}`}
        </p>
      )}
    </form>
  )
}
