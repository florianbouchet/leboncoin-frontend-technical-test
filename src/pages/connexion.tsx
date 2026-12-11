import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/errors'
import { getUser } from '../api/users'
import { getLoggedUserId } from '../utils/getLoggedUserId'
import { LOGIN_PATH, logIn, parseUserId } from '../utils/session'
import styles from '../styles/LoginPage.module.css'

/**
 * Adresse de retour après connexion : uniquement un chemin du même site.
 * Sans ce contrôle, /connexion?next=https://site-piege.com renverrait l'utilisateur ailleurs
 * juste après s'être connecté (redirection ouverte).
 * L'adresse est analysée par le même analyseur que le navigateur, puis son origine comparée :
 * une simple vérification de préfixe se laisse tromper (« /\t/site.com » devient « //site.com »).
 * Le chemin obtenu est vérifié à son tour : la normalisation peut AUSSI produire « //site.com »
 * (« /.//site.com » perd son « /. »), que le routeur lirait comme une adresse externe.
 */
function safeNextPath(next: string | string[] | undefined): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/'
  try {
    const url = new URL(next, window.location.origin)
    if (url.origin !== window.location.origin) return '/'
    if (/^\/[/\\]/.test(url.pathname) || url.pathname.startsWith(LOGIN_PATH)) return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

export default function LoginPage(): ReactElement {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  // Déjà connecté (vu par le navigateur) : direction la page demandée, sans repasser par le formulaire.
  useEffect(() => {
    if (router.isReady && getLoggedUserId() !== null) {
      void router.replace(safeNextPath(router.query.next))
    }
  }, [router])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (checking) return

    const userId = parseUserId(value)
    if (userId === null) {
      setError("L'identifiant doit être un nombre entier positif.")
      return
    }

    setChecking(true)
    setError(null)
    try {
      const user = await getUser(userId)
      if (!user) {
        setError('Aucun compte avec cet identifiant.')
        return
      }
      // Rien du compte précédent ne doit rester affiché.
      queryClient.clear()
      logIn(user.id)
      await router.replace(safeNextPath(router.query.next))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Une erreur inattendue est survenue.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <Head>
        <title>Connexion - leboncoin</title>
        <meta name="description" content="Connexion à la démo de messagerie : choisissez un compte de test." />
      </Head>

      <main className={styles.main}>
        <h1 className={styles.title}>Connexion</h1>
        <p className={styles.intro}>
          Connexion de démonstration : saisissez l&apos;identifiant d&apos;un compte de l&apos;API (1 à 4 avec les
          données de départ).
        </p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <label htmlFor="user-id" className={styles.label}>
            Identifiant du compte
          </label>
          <input
            id="user-id"
            className={styles.field}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? 'login-error' : undefined}
          />

          {error && (
            <p id="login-error" role="alert" className={styles.error}>
              {error}
            </p>
          )}

          <button type="submit" className={styles.submit} disabled={checking}>
            {checking ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </main>
    </>
  )
}
