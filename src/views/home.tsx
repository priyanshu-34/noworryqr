import { type Env, limit } from '../config/env'
import type { User } from '../db/users'
import { Layout, page } from './layout'

function LoginDialog() {
  return (
    <dialog id="login" aria-labelledby="login-title">
      <h2 id="login-title">Sign in to make more codes</h2>
      <p>You can make one editable code without an account. Sign in to make more, change links and see scans.</p>
      <p>Your first code moves into your account when you sign in from this browser.</p>
      <div class="row">
        <a class="button" href="/login?next=/">Sign in with Google</a>
        <button class="quiet" data-close>Not now</button>
      </div>
    </dialog>
  )
}

// These fields have no "name", so a WiFi password can never end up in a web address.
function LocalFields() {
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
        <p class="soft">Anyone who scans this code can join. Your WiFi details stay in your browser and are never sent to us.</p>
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
        <p class="soft">These details stay in your browser and are never sent to us.</p>
      </div>
      <div data-kind="whatsapp" hidden>
        <label for="wa-phone">WhatsApp number, with country code</label>
        <input id="wa-phone" type="tel" autocomplete="tel" maxlength={40} placeholder="+91 98765 43210" aria-describedby="message" />
        <label for="wa-message">First message <span class="soft">(optional)</span></label>
        <textarea id="wa-message" rows={2} maxlength={300} placeholder="Hi, I would like to book a table"></textarea>
        <p class="soft">The number and message stay in your browser and are never sent to us.</p>
      </div>
    </>
  )
}

function Design() {
  return (
    <details class="design">
      <summary>Add colours or a logo</summary>
      <div class="pair">
        <div><label for="dark">Code colour</label><input id="dark" type="color" value="#000000" /></div>
        <div><label for="light">Background</label><input id="light" type="color" value="#ffffff" /></div>
      </div>
      <label for="logo">Logo <span class="soft">(PNG, JPG or WebP)</span></label>
      <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" />
      <button type="button" class="link" id="remove-logo" hidden>Remove logo</button>
      <p id="design-message" role="status"></p>
      <p class="soft">Your logo stays in your browser. We do not save the design, so download the code before you leave. My codes shows it in black and white.</p>
    </details>
  )
}

export function homePage(env: Env, user: User | null) {
  const max = limit(env, 'MAX_CODES')
  return page(
    <Layout env={env} user={user} path="/" scripts
      title={`Free QR codes that never stop working | ${env.APP_NAME}`}
      description={`Make a free QR code you can edit after printing. No trial and no expiry date. ${max} editable codes free, plus unlimited fixed codes for links, WiFi, contacts and WhatsApp.`}>
      <section class="tool">
        <div>
          <h1>Free QR codes that never stop working</h1>
          <p class="lead">Print it once. Change where it goes whenever you like. There is no trial and no expiry date.</p>
          <form id="make" data-sitekey={env.TURNSTILE_SITEKEY} novalidate>
            <fieldset class="kinds">
              <legend>What should it open?</legend>
              <label class="choice"><input type="radio" name="kind" value="link" checked /><span>Web link</span></label>
              <label class="choice"><input type="radio" name="kind" value="wifi" /><span>WiFi</span></label>
              <label class="choice"><input type="radio" name="kind" value="contact" /><span>Contact</span></label>
              <label class="choice"><input type="radio" name="kind" value="whatsapp" /><span>WhatsApp</span></label>
            </fieldset>
            <div data-kind="link">
              <fieldset>
                <legend class="hidden">Type of code</legend>
                <label class="choice"><input type="radio" name="type" value="editable" checked /><span><b>Editable</b> Change the link after printing, and count scans</span></label>
                <label class="choice"><input type="radio" name="type" value="fixed" /><span><b>Fixed</b> Holds your link directly, and works without us</span></label>
              </fieldset>
              <label for="url">Your link</label>
              <input id="url" name="url" type="text" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck={false} placeholder="myshop.com/menu" aria-describedby="message" required />
              <div id="name-field">
                <label for="name">Name <span class="soft">(optional, only you see it)</span></label>
                <input id="name" name="name" type="text" maxlength={80} placeholder="Summer menu" />
              </div>
            </div>
            <LocalFields />
            <div id="check"></div>
            <p id="message" role="alert"></p>
            <button type="submit">Create QR code</button>
            <Design />
          </form>
        </div>
        <div class="result" id="result" aria-live="polite">
          <div class="empty" id="empty">Your QR code appears here</div>
          <div id="ready" hidden>
            <img id="qr" alt="" width="1024" height="1024" />
            <p id="holds"></p>
            <div class="row">
              <a class="button" id="png" download="qr-code.png">Download PNG</a>
              <a class="button quiet" id="svg" download="qr-code.svg">Download SVG</a>
            </div>
            <p id="after"></p>
          </div>
        </div>
      </section>
      <section class="text">
        <h2>Why printed QR codes stop working</h2>
        <p>Many free tools put their own short link inside your code. When the trial ends, they can switch that link off, and every card, menu and poster you printed stops working. <a href="/qr-code-stopped-working">See how to check yours</a>.</p>
        <h2>What we do differently</h2>
        <ul>
          <li>A code stops only if you delete it, or if its link is unsafe.</li>
          <li>{max} editable codes are free. Fixed codes are unlimited and need no account.</li>
          <li>You can change the link as often as you need. The printed code stays the same.</li>
        </ul>
        <h2>Which type should I choose?</h2>
        <p>Choose <b>editable</b> for anything you print, because links change. It needs our service to be running. Choose <b>fixed</b> if the link will never change. It works without us, but it cannot be edited or counted.</p>
        <p>WiFi, contact and WhatsApp codes are always fixed. If you change your WiFi password, make and print a new code.</p>
        <h2>Can I use my own colours and logo?</h2>
        <p>Yes, for free. Keep the code dark and the background light, and scan a test print with two phones before you print many.</p>
      </section>
      <LoginDialog />
    </Layout>,
  )
}
