import type { Env } from '../../config/env'
import { Article } from './article'

export const about = (env: Env) => (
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
