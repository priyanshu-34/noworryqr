import type { Env } from '../../config/env'
import { Article } from './article'

export const doTheyExpire = (env: Env) => (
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
    <p>Point your phone camera at the code and read the address without opening it. Your own website means fixed. Any other domain means editable. You can also <a href="/will-this-qr-code-die">upload a picture of the code</a> to check it.</p>
    <h2>Do codes made here expire?</h2>
    <p>No. An editable code from {env.APP_NAME} stops only if you delete it or its link is unsafe. Like every editable code, it needs the service behind it to be running. If you want a code that depends on nobody, <a href="/">make a fixed one</a>.</p>
  </Article>
)
