import { getLoggedUserId } from '../getLoggedUserId'
import { logIn, logOut, parseUserId, SESSION_COOKIE } from '../session'

afterEach(() => {
  logOut()
})

describe('parseUserId', () => {
  it('accepte un entier strictement positif', () => {
    expect(parseUserId('2')).toBe(2)
    expect(parseUserId(' 12 ')).toBe(12)
  })

  it.each(['', 'abc', '0', '-1', '1.5', '2abc', undefined])('refuse « %s »', (value) => {
    expect(parseUserId(value)).toBeNull()
  })
})

describe('session (cookie)', () => {
  it("n'a personne de connecté par défaut", () => {
    expect(getLoggedUserId()).toBeNull()
  })

  it('logIn enregistre le compte dans un cookie, getLoggedUserId le relit', () => {
    logIn(3)
    expect(document.cookie).toContain(`${SESSION_COOKIE}=3`)
    expect(getLoggedUserId()).toBe(3)
  })

  it('logOut supprime la session', () => {
    logIn(3)
    logOut()
    expect(getLoggedUserId()).toBeNull()
  })

  it('ignore un cookie invalide', () => {
    document.cookie = `${SESSION_COOKIE}=abc; path=/`
    expect(getLoggedUserId()).toBeNull()
  })
})
