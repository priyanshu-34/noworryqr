import { codesPage } from './codes-page'
import { makePage } from './make-page'

for (const button of document.querySelectorAll<HTMLElement>('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog')!.close())
}

const form = document.querySelector<HTMLFormElement>('#make')
if (form) makePage(form)
const list = document.querySelector<HTMLElement>('.codes')
if (list) codesPage(list)
