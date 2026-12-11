import { focusPageTitle } from '../focusPageTitle'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('focusPageTitle', () => {
  it('donne le focus au titre de la page, sans le rendre atteignable par Tab', () => {
    document.body.innerHTML = '<div id="contenu" tabindex="-1"><main><h1>Messages</h1></main></div>'

    focusPageTitle()

    const title = document.querySelector('h1')
    expect(title).toHaveFocus()
    expect(title).toHaveAttribute('tabindex', '-1')
  })

  it("donne le focus au contenu si la page n'a pas encore de titre (chargement en cours)", () => {
    document.body.innerHTML = '<div id="contenu" tabindex="-1"><p role="status">Chargement…</p></div>'

    focusPageTitle()

    expect(document.getElementById('contenu')).toHaveFocus()
  })
})
