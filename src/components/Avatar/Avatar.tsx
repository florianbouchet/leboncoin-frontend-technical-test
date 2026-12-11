import type { ReactElement } from 'react'
import styles from './Avatar.module.css'

// Teintes foncées : le texte blanc garde un contraste d'au moins 4,5:1 (WCAG AA).
const COLORS = ['#c2410c', '#1d4ed8', '#047857', '#7e22ce', '#be123c', '#0e7490']

interface AvatarProps {
  userId: number
  name: string
}

/** Initiale sur une couleur stable par utilisateur. Décoratif : le nom est déjà écrit à côté. */
export function Avatar({ userId, name }: AvatarProps): ReactElement {
  const initial = name.trim().charAt(0).toUpperCase() || '?'
  const color = COLORS[Math.abs(userId) % COLORS.length]

  return (
    <span className={styles.avatar} style={{ backgroundColor: color }} aria-hidden="true">
      {initial}
    </span>
  )
}
