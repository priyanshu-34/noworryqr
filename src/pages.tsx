import type { ListedCode, User } from './db'
import { type Env, limit, origin } from './env'
import { Layout, page } from './layout'

const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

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

export function codesPage(env: Env, user: User, codes: ListedCode[], max: number) {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return page(
    <Layout env={env} user={user} scripts title={`My codes | ${env.APP_NAME}`} description="Your QR codes">
      <section class="text wide">
        <h1>My codes</h1>
        <p class="soft">Signed in as {user.email}. {codes.length} of {max} editable codes used.</p>
        <p id="message" role="alert"></p>
        {codes.length === 0 && <p>You have no codes yet.</p>}
        {codes.length < max && <p><a class="button" href="/">Create a QR code</a></p>}
        <ul class="codes">
          {codes.map((code, i) => {
            const shortUrl = `${origin(env.SHORT_HOST)}/${code.id}`
            const name = code.name || 'Untitled code'
            return (
              <li data-id={code.id} data-short={shortUrl} data-url={code.url} data-name={code.name}>
                <img alt={`QR code for ${name}`} width="160" height="160" />
                <div>
                  <h2>{name}</h2>
                  <p>Goes to <span class="url">{code.url}</span></p>
                  <p class="soft">Code holds {shortUrl.replace(/^https?:\/\//, '')} · Made {day(code.created_at)}</p>
                  {code.status === 'blocked' && <p class="warn">This code is blocked because its link was unsafe. Email {env.CONTACT_EMAIL} if this is a mistake.</p>}
                  {i >= max && <p class="warn">This code keeps working, but only your {max} oldest codes can be edited.</p>}
                  <details><summary>{code.scans} {code.scans === 1 ? 'scan' : 'scans'}</summary><div class="days"></div></details>
                  <div class="row">
                    {i < max && <button data-edit>Edit</button>}
                    <a class="button quiet" data-png download={`${code.id}.png`}>PNG</a>
                    <a class="button quiet" data-svg download={`${code.id}.svg`}>SVG</a>
                    <button class="quiet" data-delete>Delete</button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
      <dialog id="edit" aria-labelledby="edit-title">
        <form novalidate>
          <h2 id="edit-title">Edit code</h2>
          <label for="url">Link</label>
          <input id="url" name="url" type="text" inputmode="url" autocapitalize="none" spellcheck={false} required />
          <label for="name">Name</label>
          <input id="name" name="name" type="text" maxlength={80} />
          <p class="error" role="alert"></p>
          <div class="row"><button type="submit">Save</button><button type="button" class="quiet" data-close>Cancel</button></div>
        </form>
      </dialog>
      <dialog id="delete" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this code?</h2>
        <p>Anyone who scans this printed code will see an error. This cannot be undone.</p>
        <p class="error" role="alert"></p>
        <div class="row"><button class="danger" data-confirm>Delete code</button><button class="quiet" data-close>Keep it</button></div>
      </dialog>
    </Layout>,
  )
}

export function reportPage(env: Env, user: User | null, form: { code?: string; reason?: string; error?: string }) {
  return page(
    <Layout env={env} user={user} title={`Report a code | ${env.APP_NAME}`} description="Report a harmful QR code">
      <section class="text">
        <h1>Report a code</h1>
        <p>Did a QR code from {env.APP_NAME} send you to a scam or harmful page? Tell us, and a person will review it.</p>
        {form.error && <p class="error" role="alert">{form.error}</p>}
        <form method="post" action="/report">
          <label for="code">Short link or code</label>
          <input id="code" name="code" type="text" value={form.code ?? ''} placeholder={`${env.SHORT_HOST}/Ab3xK9p`} autocapitalize="none" required />
          <label for="reason">What is wrong?</label>
          <textarea id="reason" name="reason" rows={4} maxlength={500} required>{form.reason ?? ''}</textarea>
          <div class="cf-turnstile" data-sitekey={env.TURNSTILE_SITEKEY}></div>
          <button type="submit">Send report</button>
        </form>
      </section>
      <script src={TURNSTILE} async defer></script>
    </Layout>,
  )
}

const MESSAGES = {
  notFound: ['This code does not work', 'It was deleted, or the link was typed wrongly. Ask the person who shared it for a new one.'],
  blocked: ['This code is blocked', 'Its link was found to be unsafe, so we stopped it to protect you. Do not enter passwords or card details on a page you reached from it.'],
  tryAgain: ['Something went wrong', 'This is a problem on our side. Please try again in a minute.'],
  pageNotFound: ['Page not found', 'There is nothing at this address.'],
  loginFailed: ['Sign in did not work', 'Please try again. If you waited a long time on the Google page, the sign in expired.'],
  reported: ['Thank you', 'We received your report and will review the code.'],
}

export function messagePage(env: Env, kind: keyof typeof MESSAGES) {
  const [title, text] = MESSAGES[kind]
  const forScanner = kind === 'notFound' || kind === 'blocked'
  return page(
    <Layout env={env} title={title!} description={text!} plain={forScanner}>
      <section class="text">
        <h1>{title}</h1>
        <p>{text}</p>
        <p><a href={`${origin(env.APP_HOST)}/`}>Go to {env.APP_NAME}</a></p>
      </section>
    </Layout>,
  )
}
