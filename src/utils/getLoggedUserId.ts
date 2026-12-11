import type { User } from '../types/user'
import { parseUserId, readSessionCookie } from './session'

// Default way to use a logged user
// Feel free to update the user ID for your tests
// or enhance it with better data source, or better user management
//
// Évolution : le compte connecté vient du cookie de session (page /connexion).
// null si personne n'est connecté, ou côté serveur (rendu statique, sans cookie).
export const getLoggedUserId = (): User['id'] | null => parseUserId(readSessionCookie())
