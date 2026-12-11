// Fuseau fixé, comme pour les dates : même texte côté serveur et navigateur.
const timeFormat = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
})

/** « 14:32 » : le jour est donné par les séparateurs de la conversation. */
export function formatMessageTime(date: Date): string {
  return timeFormat.format(date)
}
