import { checkerPage } from './checker'
import { codesPage } from './codes-page'
import { makePage } from './make-page'

for (const button of document.querySelectorAll<HTMLElement>('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog')!.close())
}

// A signed-in user finds every code in My codes.
if (document.body.dataset.user) localStorage.removeItem('lastCode')

const form = document.querySelector<HTMLFormElement>('#make')
if (form) makePage(form)
const checker = document.querySelector<HTMLElement>('#checker')
if (checker) checkerPage(checker)
const items = document.querySelectorAll<HTMLElement>('.codes > li')
if (items.length) codesPage(items)
