import type { Env } from '../config/env'
import type { User } from '../db/users'
import { Layout, page } from './layout'

const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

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
