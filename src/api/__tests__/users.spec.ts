import { request } from '../client'
import { getUser } from '../users'

jest.mock('../client')
const mockedRequest = jest.mocked(request)

describe('getUser', () => {
  // Contrairement au swagger, GET /user/:id renvoie un TABLEAU (réécrit en /users?id=…),
  // vide avec un statut 200 si le compte n'existe pas.
  it('renvoie le compte, sans son jeton', async () => {
    mockedRequest.mockResolvedValue([{ id: 2, nickname: 'Jeremie', token: 'xxxx' }])

    await expect(getUser(2)).resolves.toEqual({ id: 2, nickname: 'Jeremie' })
    expect(mockedRequest).toHaveBeenCalledWith('/user/2', expect.anything())
  })

  it("renvoie null si le compte n'existe pas (tableau vide)", async () => {
    mockedRequest.mockResolvedValue([])

    await expect(getUser(99)).resolves.toBeNull()
  })
})
