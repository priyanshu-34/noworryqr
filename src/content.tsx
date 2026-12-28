import type { Child } from 'hono/jsx'
import { type Env, limit, origin } from './env'
import { Layout, page } from './layout'

const UPDATED = '29 December 2026'

function Article({ env, path, title, description, children }: { env: Env; path: string; title: string; description: string; children?: Child }) {
  return (
    <Layout env={env} path={path} title={`${title} | ${env.APP_NAME}`} description={description}>
      <article class="text">
        <h1>{title}</h1>
        {children}
        <p class="soft">Updated {UPDATED}. Written by <a href={`https://x.com/${env.MAKER}`}>@{env.MAKER}</a>, who makes {env.APP_NAME}.</p>
      </article>
    </Layout>
  )
}

const stoppedWorking = (env: Env) => (
  <Article env={env} path="/qr-code-stopped-working" title="Why did my QR code stop working?"
    description="The usual reason is a free trial that ended. Find out in one minute what is wrong with your QR code and whether it can be saved.">
    <p class="lead">Most often, the tool that made it switched it off when a free trial or plan ended. The printed code is fine, but the short link inside it no longer leads anywhere.</p>
    <h2>Find the cause</h2>
    <ol>
      <li>Open your phone camera and point it at the code. Do not tap yet. Read the address that appears.</li>
      <li><b>You see your own website:</b> it is a fixed code. The code still works, so check that the page itself opens in a browser.</li>
      <li><b>You see a different domain:</b> it is an editable code that depends on the company that owns that domain. Sign in there and check whether your plan or trial ended.</li>
      <li><b>No address appears:</b> the print is the problem. The code may be too small, too shiny, damaged, or missing its white border.</li>
    </ol>
    <h2>Can it be saved?</h2>
    <p><b>If your plan ended:</b> only the company that owns the short link can switch it on again. That usually means paying them. Neither we nor any other tool can revive it.</p>
    <p><b>If the page moved:</b> on an editable code, change the link in the tool that made it. On a fixed code, forward the old address to the new page on your website.</p>
    <p><b>If the print is bad:</b> print it again at 2 cm or larger, dark on light, with an empty white border around it.</p>
    <h2>If you have to print again</h2>
    <p>Before you print, ask the new tool one question: what happens to my code when I stop paying? Here, it keeps working. <a href="/">Make a free code</a>, or <a href="/free-qr-code-plans-compared">compare free plans</a> first.</p>
  </Article>
)

const doTheyExpire = (env: Env) => (
  <Article env={env} path="/do-qr-codes-expire" title="Do QR codes expire?"
    description="A QR code itself never expires. A fixed code works as long as your page exists. An editable code works as long as the company behind it keeps it on.">
    <p class="lead">The printed pattern never expires. What can stop is the link inside it, and that depends on which of the two types you have.</p>
    <table>
      <thead><tr><th></th><th>Fixed (static)</th><th>Editable (dynamic)</th></tr></thead>
      <tbody>
        <tr><th>What it holds</th><td>Your real link</td><td>A short link owned by the tool</td></tr>
        <tr><th>Can it expire?</th><td>No. It works while your page exists.</td><td>Yes, if the tool switches it off or shuts down</td></tr>
        <tr><th>Change the link later</th><td>No, you must print again</td><td>Yes</td></tr>
        <tr><th>Count scans</th><td>No</td><td>Yes</td></tr>
      </tbody>
    </table>
    <h2>Do free QR codes expire?</h2>
    <p>Free fixed codes do not. Free editable codes often do, because many tools offer them only as a trial. Some also stop after a number of scans. We list what several tools say in <a href="/free-qr-code-plans-compared">free plans compared</a>.</p>
    <h2>How do I know which type I have?</h2>
    <p>Point your phone camera at the code and read the address without opening it. Your own website means fixed. Any other domain means editable.</p>
    <h2>Do codes made here expire?</h2>
    <p>No. An editable code from {env.APP_NAME} stops only if you delete it or its link is unsafe. Like every editable code, it needs the service behind it to be running. If you want a code that depends on nobody, <a href="/">make a fixed one</a>.</p>
  </Article>
)

type Plan = { name: string; url: string; free: string; after: string; paid: string }
const plans: Plan[] = [
  { name: 'Uniqode', url: 'https://www.uniqode.com/pricing', free: 'None. 14-day trial.', after: 'Editable codes become inactive unless you upgrade', paid: '$9 a month, billed yearly' },
  { name: 'QR Code Generator', url: 'https://www.qr-code-generator.com/pricing/', free: 'None. 14-day trial.', after: 'Not stated on its pricing page', paid: 'We could not read the price' },
  { name: 'QR TIGER', url: 'https://www.qrcode-tiger.com/payment', free: '3 codes, 500 scans each', after: 'Not stated on its pricing page', paid: '$7 a month' },
  { name: 'Bitly', url: 'https://bitly.com/pages/pricing', free: '2 QR codes a month, unlimited scans', after: 'Not stated on its pricing page', paid: '$10 a month, billed yearly' },
  { name: 'OpenQR', url: 'https://openqr.io/', free: 'None. 14-day trial.', after: 'Codes keep working, with a 3-second OpenQR screen first', paid: '$5 a month' },
  { name: 'QRvital', url: 'https://qrvital.com/', free: 'Fixed codes only', after: 'No plan to end. You pay once per code.', paid: '$3 once per code' },
  { name: 'Truly Free QR', url: 'https://trulyfreeqr.com/', free: 'Free, no limit stated', after: 'No plan to end', paid: 'None' },
]

const compared = (env: Env) => (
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
    <p>We read each company's own page, linked above, on {UPDATED}. We did not test the tools ourselves. "Not stated" means that we did not find an answer there, not that codes stop. Plans change, so check before you print.</p>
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

const about = (env: Env) => (
  <Article env={env} path="/about" title={`About ${env.APP_NAME}`}
    description={`Who makes ${env.APP_NAME}, why it is free, and how to reach us.`}>
    <p class="lead">{env.APP_NAME} is a small, independent tool for making QR codes that keep working after you print them.</p>
    <h2>Why it exists</h2>
    <p>People print a "free" QR code on hundreds of cards, and it dies when a trial ends. A printed code should not have an expiry date that nobody told you about.</p>
    <h2>Why it is free</h2>
    <p>One scan is one small database lookup, so a code costs us almost nothing. Later, we may show ads on the page where you make codes, or offer a paid plan with more of them. Neither will stop a code you already printed.</p>
    <h2>Contact</h2>
    <p>Email {env.CONTACT_EMAIL}, or write to <a href={`https://x.com/${env.MAKER}`}>@{env.MAKER}</a> on X. To report a harmful code, use the <a href="/report">report form</a>.</p>
  </Article>
)

const privacy = (env: Env) => (
  <Article env={env} path="/privacy" title="Privacy" description={`What ${env.APP_NAME} stores, for how long, and who else sees it.`}>
    <p class="lead">We store as little as we can. We do not sell data, show ads or track people across sites.</p>
    <h2>When you scan a code</h2>
    <p>We add one to that code's count for the day. We do not store your IP address, location or device.</p>
    <h2>When you make a code</h2>
    <ul>
      <li>We store the link, its optional name and the dates it was made and changed.</li>
      <li>We store a scrambled form of your IP address for up to 24 hours, to stop mass creation. The same is done when you send a report.</li>
      <li>Fixed codes are drawn in your browser. Their links are never sent to us.</li>
    </ul>
    <h2>When you sign in</h2>
    <p>Google gives us your email address and an account number. We do not get your password or contacts.</p>
    <h2>Cookies</h2>
    <ul>
      <li><b>session</b> keeps you signed in for 7 days.</li>
      <li><b>claim</b> lets you move your first code into your account. It lasts up to a year.</li>
      <li><b>login</b> protects the sign-in step for 10 minutes.</li>
    </ul>
    <p>Your browser also remembers your last code on this device, so you can download it again.</p>
    <h2>Other companies involved</h2>
    <ul>
      <li><b>Cloudflare</b> hosts the site, so your requests and IP address pass through it. Its Turnstile check tells people from bots.</li>
      <li><b>Google</b> handles sign in. Its Web Risk service receives the links of editable codes, to check that they are safe.</li>
    </ul>
    <h2>Deleting your data</h2>
    <p>Deleting a code turns it off for good. We keep its ID, so it is never given to anyone else. To delete your account and links, email {env.CONTACT_EMAIL} from the address you signed in with.</p>
  </Article>
)

const terms = (env: Env) => (
  <Article env={env} path="/terms" title="Terms" description={`The rules for using ${env.APP_NAME}.`}>
    <p class="lead">Use {env.APP_NAME} for honest links, and your codes keep working.</p>
    <h2>Our side</h2>
    <ul>
      <li>We do not switch off a code because of a plan, a trial or its age.</li>
      <li>We do switch off codes that lead to scams, malware or other illegal content.</li>
      <li>We work to keep scans running at all times, but we cannot promise that there will never be an outage.</li>
    </ul>
    <h2>Your side</h2>
    <ul>
      <li>Do not link to anything illegal, harmful or misleading.</li>
      <li>Do not use scripts to make codes in bulk.</li>
      <li>You are responsible for the pages your codes lead to. Test a code before you print many copies.</li>
    </ul>
    <h2>Limits</h2>
    <p>The service is provided as it is, without a guarantee. As far as the law allows, we are not responsible for costs such as reprinting. If we change these terms, we will update this page.</p>
    <p>Questions? Email {env.CONTACT_EMAIL}.</p>
  </Article>
)

const render = (content: (env: Env) => unknown) => (env: Env) => page(content(env))

export const contentPages: Record<string, (env: Env) => string> = {
  '/qr-code-stopped-working': render(stoppedWorking),
  '/do-qr-codes-expire': render(doTheyExpire),
  '/free-qr-code-plans-compared': render(compared),
  '/about': render(about),
  '/privacy': render(privacy),
  '/terms': render(terms),
}

export const publicPaths = ['/', ...Object.keys(contentPages)]

export const sitemap = (env: Env) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPaths
    .map((path) => `<url><loc>${origin(env.APP_HOST)}${path}</loc></url>`)
    .join('\n')}\n</urlset>\n`

// Account pages are not listed here. They answer with "noindex", which crawlers must be able to read.
export const robots = (env: Env) => `User-agent: *\nDisallow: /api/\n\nSitemap: ${origin(env.APP_HOST)}/sitemap.xml\n`
