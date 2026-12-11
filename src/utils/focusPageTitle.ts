/** Zone de contenu commune à toutes les pages (cible du lien d'évitement). */
export const CONTENT_ID = 'contenu'

/**
 * Après une navigation dans l'appli, place le focus sur le titre de la nouvelle page : le lecteur d'écran
 * annonce où l'on est, et Tab repart du début de la page. Le titre reste hors de l'ordre de tabulation
 * (tabindex -1). S'il n'existe pas encore (chargement), le focus va sur la zone de contenu.
 */
export function focusPageTitle(): void {
  const content = document.getElementById(CONTENT_ID)
  const title = content?.querySelector('h1')
  if (title) {
    title.setAttribute('tabindex', '-1')
    title.focus()
  } else {
    content?.focus()
  }
}
