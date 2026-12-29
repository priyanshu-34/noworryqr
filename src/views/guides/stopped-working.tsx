import type { Env } from '../../config/env'
import { Article } from './article'

export const stoppedWorking = (env: Env) => (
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
    <p>Not sure? <a href="/will-this-qr-code-die">Upload a picture of the code</a> and we will tell you what it depends on.</p>
    <h2>Can it be saved?</h2>
    <p><b>If your plan ended:</b> only the company that owns the short link can switch it on again. That usually means paying them. Neither we nor any other tool can revive it.</p>
    <p><b>If the page moved:</b> on an editable code, change the link in the tool that made it. On a fixed code, forward the old address to the new page on your website.</p>
    <p><b>If the print is bad:</b> print it again at 2 cm or larger, dark on light, with an empty white border around it.</p>
    <h2>If you have to print again</h2>
    <p>Before you print, ask the new tool one question: what happens to my code when I stop paying? Here, it keeps working. <a href="/">Make a free code</a>, or <a href="/free-qr-code-plans-compared">compare free plans</a> first.</p>
  </Article>
)
