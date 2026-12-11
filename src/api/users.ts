import type { User } from '../types/user'
import { request } from './client'
import { toPublicUser, type PublicUser } from './mappers'

/** Le jeton des utilisateurs n'a rien à faire dans l'interface : il est retiré ici. */
export async function getUsers(signal?: AbortSignal): Promise<PublicUser[]> {
  const raw = await request<User[]>('/users', { signal })
  return raw.map(toPublicUser)
}
