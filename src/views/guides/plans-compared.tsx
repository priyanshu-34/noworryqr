import { type Env, limit } from '../../config/env'
import { Article, UPDATED } from './article'

type Plan = { name: string; url: string; free: string; after: string; paid: string }
const plans: Plan[] = [
  { name: 'Uniqode', url: 'https://www.uniqode.com/pricing', free: 'None. 14-day trial.', after: 'Editable codes become inactive unless you upgrade', paid: '$9 a month, billed yearly' },
  { name: 'QR Code Generator', url: 'https://www.qr-code-generator.com/pricing/', free: 'None. 14-day trial.', after: 'Not stated on its pricing page', paid: 'We could not read the price' },
  { name: 'QR TIGER', url: 'https://www.qrcode-tiger.com/payment', free: '3 codes, 500 scans each', after: 'Its FAQ says that a code stops working when a paid plan expires', paid: '$7 a month' },
  { name: 'Bitly', url: 'https://bitly.com/pages/pricing', free: 'None. 2 codes a month, but its price table lists changing the link under paid plans.', after: 'Not stated on its pricing page', paid: '$10 a month, billed yearly' },
  { name: 'OpenQR', url: 'https://openqr.io/', free: 'None. 14-day trial.', after: 'Codes keep working, with a 3-second OpenQR screen first. Editing needs a plan.', paid: '$5 a month' },
  { name: 'QRvital', url: 'https://qrvital.com/', free: 'None. Fixed codes are free.', after: 'No plan to end. You pay once per code.', paid: '$3 once per code, less in packs' },
  { name: 'Truly Free QR', url: 'https://trulyfreeqr.com/', free: 'Free, no limit stated. You can edit only in the browser that made the code.', after: 'No plan to end', paid: 'None' },
]

export const compared = (env: Env) => (
  <Article env={env} path="/free-qr-code-plans-compared" title="Free QR code plans compared"
    description="What eight tools say about free editable QR codes: how many you get, what happens when a trial or plan ends, and the cheapest paid price.">
    <p class="lead">For anything you print, look at the third column first. It tells you whether your code can stop working later.</p>
    <div class="scroll" tabindex={0} role="region" aria-label="Comparison table">
      <table>
        <thead><tr><th>Tool</th><th>Free editable codes</th><th>When the trial or plan ends</th><th>Cheapest paid</th></tr></thead>
        <tbody>
          <tr><th>{env.APP_NAME}</th><td>{limit(env, 'MAX_CODES')} codes, no scan limit</td><td>There is no trial. Codes keep working.</td><td>None yet</td></tr>
          {plans.map((p) => <tr><th><a href={p.url} rel="nofollow">{p.name}</a></th><td>{p.free}</td><td>{p.after}</td><td>{p.paid}</td></tr>)}
        </tbody>
      </table>
    </div>
    <h2>How we made this table</h2>
    <p>We read each company's own pages, starting with the one linked above, on {UPDATED}. We did not test the tools ourselves. "Not stated" means that we did not find an answer there, not that codes stop. Plans change, so check before you print.</p>
    <p>We make {env.APP_NAME}, so we are not neutral. If something is wrong, email {env.CONTACT_EMAIL} and we will correct it.</p>
    <h2>What to ask before you print</h2>
    <ul>
      <li>Is this a free plan or a trial?</li>
      <li>Does the code keep working if I stop paying?</li>
      <li>Is there a scan limit?</li>
      <li>Do I need an editable code at all? <a href="/do-qr-codes-expire">A fixed code</a> depends on nobody.</li>
    </ul>
  </Article>
)
