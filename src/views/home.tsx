import { type Env, limit } from '../config/env'
import type { User } from '../db/users'
import { Icon } from './icons'
import { Layout, page } from './layout'
import { PrintDialog } from './print-dialog'

function LoginDialog() {
  return (
    <dialog id="login" aria-labelledby="login-title">
      <h2 id="login-title">Sign in to make more codes</h2>
      <p>You can make one editable code without an account. Sign in to make more, change links and see scans.</p>
      <p>Your first code moves into your account when you sign in from this browser.</p>
      <div class="row">
        <a class="button" href="/login?next=/">Continue with Google</a>
        <button class="quiet" data-close>Not now</button>
      </div>
      <p class="soft">Google gives us your email address and an account number. We never see your password.</p>
    </dialog>
  )
}

// These fields have no "name", so a WiFi password can never end up in a web address.
function LocalFields({ signedIn }: { signedIn: boolean }) {
  const kept = 'saved in your account, and encrypted in our database.'
  return (
    <>
      <div data-kind="wifi" hidden>
        <label for="ssid">WiFi name</label>
        <input id="ssid" type="text" autocomplete="off" autocapitalize="none" spellcheck={false} aria-describedby="message" />
        <div id="password-field">
          <label for="password">WiFi password</label>
          <input id="password" type="text" autocomplete="off" autocapitalize="none" spellcheck={false} aria-describedby="message" />
        </div>
        <label class="check"><input id="open" type="checkbox" /> This network has no password</label>
        <label class="check"><input id="hidden-network" type="checkbox" /> This network is hidden</label>
        <p class="soft">Anyone who scans this code can join. {signedIn ? `Your WiFi details are ${kept}` : 'Your WiFi details stay in your browser and are never sent to us.'}</p>
      </div>
      <div data-kind="contact" hidden>
        <div class="pair">
          <div><label for="first">First name</label><input id="first" type="text" autocomplete="given-name" maxlength={80} aria-describedby="message" /></div>
          <div><label for="last">Last name</label><input id="last" type="text" autocomplete="family-name" maxlength={80} /></div>
        </div>
        <label for="phone">Phone <span class="soft">(optional)</span></label>
        <input id="phone" type="tel" autocomplete="tel" maxlength={40} placeholder="+91 98765 43210" aria-describedby="message" />
        <label for="email">Email <span class="soft">(optional)</span></label>
        <input id="email" type="email" autocomplete="email" maxlength={200} aria-describedby="message" />
        <label for="company">Company <span class="soft">(optional)</span></label>
        <input id="company" type="text" autocomplete="organization" maxlength={120} />
        <label for="website">Website <span class="soft">(optional)</span></label>
        <input id="website" type="text" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck={false} maxlength={300} aria-describedby="message" />
        <p class="soft">{signedIn ? `These details are ${kept}` : 'These details stay in your browser and are never sent to us.'}</p>
      </div>
      <div data-kind="whatsapp" hidden>
        <label for="wa-phone">WhatsApp number, with country code</label>
        <input id="wa-phone" type="tel" autocomplete="tel" maxlength={40} placeholder="+91 98765 43210" aria-describedby="message" />
        <label for="wa-message">First message <span class="soft">(optional)</span></label>
        <textarea id="wa-message" rows={2} maxlength={300} placeholder="Hi, I would like to book a table"></textarea>
        <p class="soft">{signedIn ? `The number and message are ${kept}` : 'The number and message stay in your browser and are never sent to us.'}</p>
      </div>
    </>
  )
}

const COLOURS = [['Black', '#000000'], ['Green', '#0a6b4b'], ['Blue', '#1d4e9e'], ['Red', '#a3262e'], ['Purple', '#5b3a9b']]
const FRAME_WORDS = ['Scan me', 'Menu', 'Free WiFi']

function Design() {
  return (
    <div>
      <fieldset>
        <legend>Colour</legend>
        <div class="swatches">
          {COLOURS.map(([name, dark]) => <button type="button" data-dark={dark} aria-label={name} aria-pressed="false"></button>)}
        </div>
      </fieldset>
      <div class="row">
        <label class="button quiet upload"><Icon name="plus" /> Add logo<input id="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <button type="button" class="link" id="remove-logo" hidden>Remove logo</button>
      </div>
      <label for="frame">Frame text <span class="soft">(optional)</span></label>
      <input id="frame" type="text" maxlength={24} autocomplete="off" placeholder="Scan me" aria-describedby="design-message" />
      <div class="words">
        {FRAME_WORDS.map((words) => <button type="button" class="quiet" data-words={words}>{words}</button>)}
        <button type="button" class="link" id="remove-frame" hidden>Remove frame</button>
      </div>
      <details>
        <summary>More colours</summary>
        <div class="pair">
          <div><label for="dark">Code colour</label><input id="dark" type="color" value="#000000" /></div>
          <div><label for="light">Background</label><input id="light" type="color" value="#ffffff" /></div>
        </div>
      </details>
      <p id="design-message" role="status"></p>
    </div>
  )
}

export function homePage(env: Env, user: User | null) {
  const max = limit(env, 'MAX_CODES')
  return page(
    <Layout env={env} user={user} path="/" scripts
      title={`Free QR codes that never stop working | ${env.APP_NAME}`}
      description={`Make a free QR code you can edit after printing. No trial and no expiry date. ${max} editable codes free, plus unlimited fixed codes for links, WiFi, contacts and WhatsApp.`}>
      <div class="hero">
        <h1>Free QR codes that never stop working</h1>
        <p>Print it once and change where it goes whenever you like. No trial and no expiry date.</p>
      </div>
      <div class="tool">
        <div>
          <form id="make" data-sitekey={env.TURNSTILE_SITEKEY} novalidate>
            <fieldset>
              <legend class="hidden">What should it open?</legend>
              <div class="tabs">
                <label><input type="radio" name="kind" value="link" checked /><Icon name="link" />Link</label>
                <label><input type="radio" name="kind" value="wifi" /><Icon name="wifi" />WiFi</label>
                <label><input type="radio" name="kind" value="contact" /><Icon name="person" />Contact</label>
                <label><input type="radio" name="kind" value="whatsapp" /><Icon name="chat" />WhatsApp</label>
              </div>
            </fieldset>
            <div data-kind="link">
              <label for="url">Your link</label>
              <input id="url" name="url" type="text" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck={false} placeholder="myshop.com/menu" aria-describedby="message" required />
              <fieldset>
                <legend class="hidden">Type of code</legend>
                <div class="choices">
                  <label class="choice"><input type="radio" name="type" value="editable" checked /><b>Editable</b> Change the link after printing, and count scans</label>
                  <label class="choice"><input type="radio" name="type" value="fixed" /><b>Fixed</b> Holds your link directly, and works without us</label>
                </div>
              </fieldset>
              <div id="name-field">
                <label for="name">Name <span class="soft">(optional, only you see it)</span></label>
                <input id="name" name="name" type="text" maxlength={80} placeholder="Summer menu" />
              </div>
            </div>
            <LocalFields signedIn={!!user} />
            <div id="check"></div>
            <p id="message" class="error" role="alert"></p>
            <button type="submit">Create QR code</button>
          </form>
        </div>
        <div class="result" id="result">
          <img id="sample" src="/sample.svg" alt="" width="1024" height="1024" />
          <img id="qr" alt="" width="1024" height="1024" hidden />
          <p id="holds" aria-live="polite">Your code appears here</p>
          <Design />
          <div id="ready" hidden>
            <p id="scan-test" role="status"></p>
            <div class="row">
              <a class="button" id="png" download="qr-code.png" aria-label="Download PNG"><Icon name="download" />Download PNG</a>
              <a class="button quiet" id="svg" download="qr-code.svg" aria-label="Download SVG">SVG</a>
              <button type="button" class="quiet" id="print-code">Print</button>
            </div>
            <p id="after"></p>
            <p id="claim" hidden><a href="/login?next=/codes">Sign in</a> to edit this code later. Without an account, this code keeps working but cannot be changed.</p>
          </div>
        </div>
      </div>
      <section class="block">
        <h2>Your printed code stays the same. Its link can change.</h2>
        <ol class="steps">
          <li><h3>Print it once</h3><p>Put the code on a menu, card, sign or box. PNG and SVG are both ready for print.</p></li>
          <li><h3>Change the link any time</h3><p>Sign in, edit the link, and every printed copy opens the new page.</p></li>
          <li><h3>It keeps working</h3><p>A code stops only if you delete it, or if its link is unsafe. {max} editable codes are free, and fixed codes are unlimited.</p></li>
        </ol>
      </section>
      <section class="block" id="coming-soon">
        <h2>Coming soon</h2>
        <p class="soft">These are not ready yet. We are planning to add them next.</p>
        <ul class="soon">
          <li><h3>Saved designs</h3><p>Keep the colours and logo with each code in your account.</p></li>
          <li><h3>More types of code</h3><p>Email, phone, plain text, UPI payment and map location.</p></li>
          <li><h3>Many codes at once</h3><p>Upload a spreadsheet and get one code for each table or product.</p></li>
          <li><h3>More languages</h3><p>Use the site in Hindi and other languages.</p></li>
        </ul>
      </section>
      <section class="block questions">
        <h2>Questions</h2>
        <details>
          <summary>Why do printed QR codes stop working?</summary>
          <p>Many free tools put their own short link inside your code. When the trial ends, they can switch that link off, and every card, menu and poster you printed stops working. <a href="/qr-code-stopped-working">See why</a>, or <a href="/will-this-qr-code-die">check your code</a>.</p>
        </details>
        <details>
          <summary>Editable or fixed, which should I choose?</summary>
          <p>Choose editable for anything you print, because links change. It needs our service to be running. Choose fixed if the link will never change. It works without us, but it cannot be edited or counted.</p>
          <p>WiFi, contact and WhatsApp codes are always fixed. If you change your WiFi password, make and print a new code.</p>
        </details>
        <details>
          <summary>Can I use my own colours, logo and text?</summary>
          <p>Yes, for free. You can also put a frame around the code with words such as "Scan me". Keep the code dark and the background light, and scan a test print with two phones before you print many.</p>
        </details>
      </section>
      <LoginDialog />
      <PrintDialog />
    </Layout>,
  )
}
