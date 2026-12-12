/**
 * Les données du cache contiennent des `Date` (heure des messages, date du dernier message).
 * Next transmet les données du rendu serveur en JSON, qui ferait d'une date une simple chaîne :
 * on l'emballe avant l'envoi, et on la reconstruit à l'arrivée dans le navigateur.
 */
const DATE_TAG = '__date'

export function serializeDates(value: unknown): unknown {
  if (value instanceof Date) return { [DATE_TAG]: value.getTime() }
  if (Array.isArray(value)) return value.map(serializeDates)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeDates(item)]))
  }
  return value
}

export function deserializeDates(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(deserializeDates)
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
    if (entries.length === 1 && entries[0][0] === DATE_TAG && typeof entries[0][1] === 'number') {
      return new Date(entries[0][1])
    }
    return Object.fromEntries(entries.map(([key, item]) => [key, deserializeDates(item)]))
  }
  return value
}
