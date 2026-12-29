import type { Env } from '../../config/env'
import { Icon } from '../icons'
import { Article } from './article'

export const checker = (env: Env) => (
  <Article env={env} path="/will-this-qr-code-die" title="Will this QR code die?" scripts
    description="Upload any QR code to see what is inside it and whether a company can switch it off. Free, no sign-up, and the picture stays in your browser.">
    <p class="lead">Upload a photo or screenshot of any QR code. We show what is inside it, and whether a company can switch it off.</p>
    <div id="checker" data-own={env.SHORT_HOST}>
      <label class="button upload"><Icon name="plus" /> Choose a picture<input id="photo" type="file" accept="image/*" /></label>
      <p class="soft">You can also paste a screenshot. The picture stays in your browser and is never sent to us. We do not open the link.</p>
      <div id="verdict" role="status" hidden>
        <h2 id="verdict-title"></h2>
        <p id="verdict-text"></p>
        <p id="verdict-link" class="url"></p>
      </div>
    </div>
    <h2>Why can a QR code die?</h2>
    <p>The printed pattern never expires. But many tools put their own short link inside your code, and that link sends people to your page. If the company switches the link off, every printed copy stops working.</p>
    <h2>How does this check work?</h2>
    <ul>
      <li>We read the text inside the code and look at the address.</li>
      <li>If it belongs to a link or QR code company we know, the code depends on that company.</li>
      <li>If it looks like a short link, we say "maybe", because only you know whether you own that website.</li>
      <li>We cannot see whether a plan or trial is about to end. Sign in to the tool that made the code to check that.</li>
    </ul>
    <h2>What should I do if my code can die?</h2>
    <p>Check your plan before you print more copies. For new prints, <a href="/">make a free code here</a>. A fixed code depends on nobody. An editable code needs our service, but we never switch it off because of a plan or a trial.</p>
    <p>Has it already stopped? See <a href="/qr-code-stopped-working">why a QR code stops working</a>.</p>
  </Article>
)
