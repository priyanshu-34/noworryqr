import { checkerPage } from './checker'
import { codesPage } from './codes-page'
import { storeDesign } from './design'
import { makePage } from './make-page'

for (const button of document.querySelectorAll<HTMLElement>('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog')!.close())
}

// A signed-in user finds every code in My codes. The first code brings the design it got before signing in.
if (document.body.dataset.user) {
  const [code, design] = ['lastCode', 'lastDesign'].map((key) => localStorage.getItem(key))
  localStorage.removeItem('lastCode')
  localStorage.removeItem('lastDesign')
  if (code && design) {
    storeDesign(`/api/designs/${code.split('/').pop()}`, JSON.parse(design))
      .then(() => { if (location.pathname === '/codes') location.reload() }, () => {})
  }
}

const form = document.querySelector<HTMLFormElement>('#make')
if (form) makePage(form)
const checker = document.querySelector<HTMLElement>('#checker')
if (checker) checkerPage(checker)
const items = document.querySelectorAll<HTMLElement>('.codes > li')
if (items.length) codesPage(items)
