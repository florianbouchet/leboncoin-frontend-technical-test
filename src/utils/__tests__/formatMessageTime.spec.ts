import { formatMessageTime } from '../formatMessageTime'

describe('formatMessageTime', () => {
  it("donne l'heure de Paris en hiver (UTC+1)", () => {
    expect(formatMessageTime(new Date('2026-12-11T13:32:00Z'))).toBe('14:32')
  })

  it("donne l'heure de Paris en été (UTC+2)", () => {
    expect(formatMessageTime(new Date('2021-07-07T09:04:27Z'))).toBe('11:04')
  })

  it('complète les heures et minutes à deux chiffres', () => {
    expect(formatMessageTime(new Date('2026-12-10T23:05:00Z'))).toBe('00:05')
  })
})
