import type { Env } from '../../config/env'
import { Article } from './article'

export const privacy = (env: Env) => (
  <Article env={env} path="/privacy" title="Privacy" description={`What ${env.APP_NAME} stores, for how long, and who else sees it.`}>
    <p class="lead">We store as little as we can. We do not sell data, show ads or track people across sites.</p>
    <h2>When you scan a code</h2>
    <p>We add one to that code's count for the day. We do not store your IP address, location or device.</p>
    <h2>When you make a code</h2>
    <ul>
      <li>We store the link, its optional name and the dates it was made and changed.</li>
      <li>We store a scrambled form of your IP address for up to 24 hours, to stop mass creation. The same is done when you send a report.</li>
      <li>We store what you write in a report for up to 90 days.</li>
      <li>Fixed codes are drawn in your browser. If you are not signed in, their links, WiFi details, contacts, WhatsApp numbers and messages are never sent to us.</li>
      <li>If you are signed in, we save your fixed codes in your account until you delete them. That includes WiFi passwords and contact details. They are encrypted in our database.</li>
      <li>Pictures you upload to <a href="/will-this-qr-code-die">check a QR code</a> stay in your browser.</li>
      <li>If you are not signed in, colours, logos and frame text stay in your browser. If you are signed in, we save them with your code until you delete it. They are encrypted in our database.</li>
    </ul>
    <h2>When you visit any page</h2>
    <p>To stop abuse, Cloudflare counts requests from your IP address for one minute. We do not keep these counts.</p>
    <h2>When you sign in</h2>
    <p>Google gives us your email address and an account number. We do not get your password or contacts.</p>
    <h2>Cookies</h2>
    <ul>
      <li><b>session</b> keeps you signed in for 7 days.</li>
      <li><b>claim</b> lets you move your first code into your account. It lasts up to a year.</li>
      <li><b>login</b> protects the sign-in step for 10 minutes.</li>
    </ul>
    <p>Your browser also remembers your last code and its design on this device, so you can download it again.</p>
    <h2>Other companies involved</h2>
    <ul>
      <li><b>Cloudflare</b> hosts the site, so your requests and IP address pass through it. Its Turnstile check tells people from bots. We also ask it whether the website in an editable code is unsafe, and send only the website name.</li>
      <li><b>Google</b> handles sign in.</li>
    </ul>
    <h2>Deleting your data</h2>
    <p>Deleting a code turns it off for good and removes its link, name and design. We keep its ID and scan counts, so the ID is never given to anyone else. Deleting a saved fixed code removes it completely. To delete your account, links and saved codes, email {env.CONTACT_EMAIL} from the address you signed in with.</p>
  </Article>
)
