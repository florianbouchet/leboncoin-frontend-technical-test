import { getLoggedUserId } from '../getLoggedUserId'
import { logIn, logOut } from '../session'

// Le compte connecté vient désormais de la session (cookie) : voir aussi session.spec.ts.
describe('getLoggedUserId', () => {
  afterEach(() => {
    logOut()
  })

  it('should return logged user id', () => {
    const expected = 1
    logIn(expected)

    expect(getLoggedUserId()).toEqual(expected)
  })
})
