// Locale et fuseau fixés : sans eux, le serveur (souvent en UTC) et le navigateur
// produiraient un texte différent et React signalerait une erreur d'hydratation.
const LOCALE = 'fr-FR'
const TIME_ZONE = 'Europe/Paris'

const yearFormat = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', timeZone: TIME_ZONE })
const dayMonthFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', timeZone: TIME_ZONE })
const fullFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIME_ZONE,
})

/** « 24 avril » pour l'année en cours, « 24 avril 2021 » sinon (comme sur le croquis). */
export function formatConversationDate(date: Date, now: Date = new Date()): string {
  const sameYear = yearFormat.format(date) === yearFormat.format(now)
  return sameYear ? dayMonthFormat.format(date) : fullFormat.format(date)
}
