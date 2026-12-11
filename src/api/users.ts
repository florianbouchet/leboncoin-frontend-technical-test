import type { User } from '../types/user'
import { request } from './client'
import { toPublicUser, type PublicUser } from './mappers'

/** Le jeton des utilisateurs n'a rien à faire dans l'interface : il est retiré ici. */
export async function getUsers(signal?: AbortSignal): Promise<PublicUser[]> {
  const raw = await request<User[]>('/users', { signal })
  return raw.map(toPublicUser)
}

/**
 * Contrairement au swagger, GET /user/:id renvoie un TABLEAU (routes.json le réécrit en /users?id=…),
 * vide avec un statut 200 si le compte n'existe pas. null = aucun compte.
 */
export async function getUser(userId: number, signal?: AbortSignal): Promise<PublicUser | null> {
  const raw = await request<User[]>(`/user/${userId}`, { signal })
  return raw[0] ? toPublicUser(raw[0]) : null
}
