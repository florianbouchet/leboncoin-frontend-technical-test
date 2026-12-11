// Locale et fuseau fixés, comme pour la liste : même texte côté serveur et navigateur.
const LOCALE = 'fr-FR'
const TIME_ZONE = 'Europe/Paris'

const dayKeyFormat = new Intl.DateTimeFormat(LOCALE, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: TIME_ZONE,
})
const yearFormat = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', timeZone: TIME_ZONE })
const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE })
const dayMonthFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', timeZone: TIME_ZONE })
const fullFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIME_ZONE,
})

/** Jour calendaire à Paris (« 11/12/2026 ») : sert à comparer deux dates, ou à grouper les messages par jour. */
export function parisDayKey(date: Date): string {
  return dayKeyFormat.format(date)
}

/** « aujourd'hui à 14:45 », « le 24 avril à 10:30 » ou « le 7 juillet 2021 à 11:04 » (croquis : « today at 2:45 PM »). */
export function formatLastMessageDate(date: Date, now: Date = new Date()): string {
  const time = timeFormat.format(date)
  if (parisDayKey(date) === parisDayKey(now)) return `aujourd'hui à ${time}`

  const sameYear = yearFormat.format(date) === yearFormat.format(now)
  const day = sameYear ? dayMonthFormat.format(date) : fullFormat.format(date)
  return `le ${day} à ${time}`
}
