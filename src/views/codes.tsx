import { type Env, origin } from '../config/env'
import type { ListedCode } from '../db/codes'
import type { User } from '../db/users'
import type { Saved } from '../services/saved'
import { DesignFields } from './design'
import { Icon } from './icons'
import { Layout, page } from './layout'
import { PrintDialog } from './print-dialog'

/** One bar for each day. SVG attributes set the heights, because our security rules block inline styles. */
function Week({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts)
  return (
    <svg viewBox={`0 0 ${counts.length * 10 - 2} 100`} preserveAspectRatio="none" role="img" aria-label={`Scans on the last 7 days, oldest first: ${counts.join(', ')}`}>
      {counts.map((count, i) => {
        const height = count ? Math.max(6, (count / max) * 100) : 0
        return <rect x={i * 10} y={100 - height} width="8" height={height} />
      })}
    </svg>
  )
}

const KIND = { link: 'Link', wifi: 'WiFi', contact: 'Contact', whatsapp: 'WhatsApp' }

export function codesPage(env: Env, user: User, codes: (ListedCode & { week: number[] })[], saved: Saved[], max: number) {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return page(
    <Layout env={env} user={user} current="/codes" scripts title={`My codes | ${env.APP_NAME}`} description="Your QR codes">
      <section>
        <div class="top">
          <div>
            <h1>My codes</h1>
            <p class="soft">{codes.length} of {max} free editable codes used. Signed in as {user.email}.</p>
          </div>
          <a class="button" href="/"><Icon name="plus" />New QR code</a>
        </div>
        <p id="message" class="error" role="alert"></p>
        {codes.length + saved.length === 0 && <p>You have no codes yet.</p>}
        <ul class="codes">
          {codes.map((code, i) => {
            const shortUrl = `${origin(env.SHORT_HOST)}/${code.id}`
            const name = code.name || 'Untitled code'
            return (
              <li data-path={`/api/codes/${code.id}`} data-design={`/api/designs/${code.id}`} data-designed={!!code.designed || undefined} data-text={shortUrl} data-url={code.url} data-name={code.name}>
                <img alt={`QR code for ${name}`} width="132" height="132" />
                <div>
                  <h2>{name}</h2>
                  <p>Opens <span class="url">{code.url}</span></p>
                  <p class="soft">Code holds {shortUrl.replace(/^https?:\/\//, '')} · Made {day(code.created_at)}</p>
                  {code.status === 'blocked' && <p class="warn">This code is blocked because its link was unsafe. Email {env.CONTACT_EMAIL} if this is a mistake.</p>}
                  {i >= max && <p class="warn">This code keeps working, but only the first {max} codes in your account can be edited.</p>}
                  <div class="row">
                    {i < max && <button data-edit>Edit link</button>}
                    <a class="button quiet" data-png download={`${code.id}.png`}><Icon name="download" />PNG</a>
                    <a class="button quiet" data-svg download={`${code.id}.svg`}><Icon name="download" />SVG</a>
                    <button class="quiet" data-print>Print</button>
                    <button class="quiet" data-restyle>Design</button>
                    <button class="link bad" data-delete>Delete</button>
                  </div>
                </div>
                <div class="scans">
                  <p class="soft"><strong>{code.scans}</strong> {code.scans === 1 ? 'scan' : 'scans'} in total</p>
                  {code.week.some(Boolean) && <Week counts={code.week} />}
                  <details><summary>Scans per day</summary><div class="days"></div></details>
                </div>
              </li>
            )
          })}
        </ul>
        {saved.length > 0 && (
          <>
            <h2>Fixed codes</h2>
            <p class="soft">These cannot be edited or counted. They work without us.</p>
            <ul class="codes">
              {saved.map(({ id, created_at, designed, content }) => {
                const title = content ? content.title || `${KIND[content.kind]} code` : 'This saved code cannot be opened'
                return (
                  <li data-path={`/api/saved/${id}`} data-design={`/api/designs/${id}`} data-designed={!!designed || undefined} data-text={content?.text} data-fixed>
                    {content ? <img alt={`QR code for ${title}`} width="132" height="132" /> : <div></div>}
                    <div>
                      <h3>{title}</h3>
                      <p class="soft">{content && `${KIND[content.kind]} · `}Made {day(created_at)}</p>
                      <div class="row">
                        {content && <a class="button quiet" data-png download={`${content.kind}-qr-code.png`}><Icon name="download" />PNG</a>}
                        {content && <a class="button quiet" data-svg download={`${content.kind}-qr-code.svg`}><Icon name="download" />SVG</a>}
                        {content && <button class="quiet" data-print>Print</button>}
                        {content && <button class="quiet" data-restyle>Design</button>}
                        <button class="link bad" data-delete>Delete</button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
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
      <dialog id="design" aria-labelledby="design-title">
        <form novalidate>
          <h2 id="design-title">Design</h2>
          <p class="soft">Printed copies keep their old look. They still work.</p>
          <div class="result">
            <img id="design-qr" alt="Your code with this design" width="1024" height="1024" />
            <DesignFields />
            <p id="scan-test" role="status"></p>
          </div>
          <p class="error" role="alert"></p>
          <div class="row"><button type="submit">Save design</button><button type="button" class="quiet" data-close>Cancel</button></div>
        </form>
      </dialog>
      <PrintDialog />
      <dialog id="delete" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this code?</h2>
        <p data-for="editable">Anyone who scans this printed code will see an error. This cannot be undone.</p>
        <p data-for="fixed">Printed copies keep working. This removes it from your account, and cannot be undone.</p>
        <p class="error" role="alert"></p>
        <div class="row"><button class="danger" data-confirm>Delete code</button><button class="quiet" data-close>Keep it</button></div>
      </dialog>
    </Layout>,
  )
}
