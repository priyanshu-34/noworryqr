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

export function homePage(env: Env, user: User | null) {
  const max = limit(env, 'MAX_CODES')
  return page(
    <Layout env={env} user={user} path="/" scripts
      title={`Free QR codes that never stop working | ${env.APP_NAME}`}
      description={`Make a free QR code you can edit after printing. No trial and no expiry date. ${max} editable codes free, plus unlimited fixed codes.`}>
      <section class="tool">
        <div>
          <h1>Free QR codes that never stop working</h1>
          <p class="lead">Print it once. Change where it goes whenever you like. There is no trial and no expiry date.</p>
          <form id="make" data-sitekey={env.TURNSTILE_SITEKEY} novalidate>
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
            <div id="check"></div>
            <p id="message" role="alert"></p>
            <button type="submit">Create QR code</button>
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
      </section>
      <LoginDialog />
    </Layout>,
  )
}
