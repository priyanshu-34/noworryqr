import { codesPage } from './codes-page'
import { makePage } from './make-page'

for (const button of document.querySelectorAll<HTMLElement>('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog')!.close())
}

// A signed-in user finds every code in My codes.
if (document.body.dataset.user) localStorage.removeItem('lastCode')

const form = document.querySelector<HTMLFormElement>('#make')
if (form) makePage(form)
const list = document.querySelector<HTMLElement>('.codes')
if (list) codesPage(list)
