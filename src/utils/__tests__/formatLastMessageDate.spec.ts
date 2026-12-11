import { formatLastMessageDate } from '../formatLastMessageDate'

// « Maintenant » est injecté pour que les tests ne dépendent pas de la date du jour.
const now = new Date('2026-12-11T16:00:00Z')

describe('formatLastMessageDate', () => {
  it("dit « aujourd'hui » pour un message du jour (heure de Paris)", () => {
    expect(formatLastMessageDate(new Date('2026-12-11T13:45:00Z'), now)).toBe("aujourd'hui à 14:45")
  })

  it("donne le jour et le mois pour l'année en cours", () => {
    expect(formatLastMessageDate(new Date('2026-04-24T08:30:00Z'), now)).toBe('le 24 avril à 10:30')
  })

  it("ajoute l'année si ce n'est pas l'année en cours", () => {
    expect(formatLastMessageDate(new Date('2021-07-07T09:04:27Z'), now)).toBe('le 7 juillet 2021 à 11:04')
  })

  it('compare les jours dans le fuseau de Paris, pas en UTC', () => {
    // 10 décembre 23 h 30 UTC = 11 décembre 0 h 30 à Paris
    expect(formatLastMessageDate(new Date('2026-12-10T23:30:00Z'), now)).toBe("aujourd'hui à 00:30")
  })
})
