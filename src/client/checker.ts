import { type Inspection, inspect } from '../lib/inspect'
import { $ } from './dom'
import { readPhoto } from './scan'

function answer(result: Inspection): [title: string, text: string] {
  if (result.kind === 'direct') return ['No, nobody can switch this code off.', `It holds ${result.what} itself, so it does not depend on any company.`]
  const { host } = result
  switch (result.kind) {
    case 'ours': return ['It needs us to keep running.', 'It goes through our short link. We never switch a code off because of a plan, a trial or its age.']
    case 'company': return ['Yes, this code can die.', `It goes through ${host}, which makes short links or QR codes. If your plan or trial there ends, or the company closes, every printed copy can stop working.`]
    case 'short': return ['Maybe. This looks like a short link.', `It goes to ${host}. If that is not your own website, the code depends on whoever owns it. They can switch it off.`]
    case 'website': return [`No, if ${host} is your own website.`, 'The code holds that link directly, so it works while the page exists. If you do not know that website, the code depends on whoever owns it.']
  }
}

export function checkerPage(tool: HTMLElement) {
  const input = $<HTMLInputElement>('#photo')
  const result = $('#verdict')
  let turn = 0

  async function check(file: Blob) {
    const mine = ++turn
    const show = (title: string, text: string, link = '') => {
      if (mine !== turn) return
      $('#verdict-title').textContent = title
      $('#verdict-text').textContent = text
      $('#verdict-link').textContent = link
      $('#verdict-link').hidden = !link
      result.hidden = false
    }
    show('Reading…', '')
    try {
      const text = await readPhoto(file)
      if (!text) return show('We could not find a QR code.', 'Crop the picture so that the code fills most of it, or take a sharper photo from straight above.')
      const found = inspect(text, tool.dataset.own!)
      // Only links are shown. Other codes can hold a WiFi password.
      show(...answer(found), found.kind === 'direct' ? '' : text)
    } catch {
      show('We could not read this file.', 'Use a photo or screenshot, such as a PNG or JPG file.')
    }
  }
  input.addEventListener('change', async () => {
    const file = input.files?.[0]
    if (!file) return
    await check(file)
    input.value = '' // so the same file can be chosen again
  })
  addEventListener('paste', (event) => {
    const file = [...(event.clipboardData?.files ?? [])].find(({ type }) => type.startsWith('image/'))
    if (file) void check(file)
  })
}
