import type { Env } from '../../config/env'
import { Article } from './article'

export const terms = (env: Env) => (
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
