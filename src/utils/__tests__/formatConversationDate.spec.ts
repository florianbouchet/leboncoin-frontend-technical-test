import { formatConversationDate } from '../formatConversationDate'

// « Maintenant » est injecté pour que les tests ne dépendent pas de la date du jour.
const now = new Date('2026-12-11T12:00:00Z')

describe('formatConversationDate', () => {
  it("affiche le jour et le mois pour l'année en cours", () => {
    expect(formatConversationDate(new Date('2026-04-24T10:00:00Z'), now)).toBe('24 avril')
  })

  it("ajoute l'année si ce n'est pas l'année en cours", () => {
    expect(formatConversationDate(new Date('2021-04-24T10:00:00Z'), now)).toBe('24 avril 2021')
  })

  it("utilise le fuseau de Paris, pas celui de la machine (même HTML côté serveur et navigateur)", () => {
    // 23 avril 23 h 30 UTC = 24 avril 1 h 30 à Paris
    expect(formatConversationDate(new Date('2026-04-23T23:30:00Z'), now)).toBe('24 avril')
  })
})
