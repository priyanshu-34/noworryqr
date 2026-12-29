import { type Env, origin } from '../config/env'
import type { ListedCode } from '../db/codes'
import type { User } from '../db/users'
import { Icon } from './icons'
import { Layout, page } from './layout'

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

export function codesPage(env: Env, user: User, codes: (ListedCode & { week: number[] })[], max: number) {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return page(
    <Layout env={env} user={user} current="/codes" scripts title={`My codes | ${env.APP_NAME}`} description="Your QR codes">
      <section>
        <div class="top">
          <div>
            <h1>My codes</h1>
            <p class="soft">{codes.length} of {max} free editable codes used. Signed in as {user.email}.</p>
          </div>
          {codes.length < max && <a class="button" href="/"><Icon name="plus" />New QR code</a>}
        </div>
        <p id="message" class="error" role="alert"></p>
        {codes.length === 0 && <p>You have no codes yet.</p>}
        <ul class="codes">
          {codes.map((code, i) => {
            const shortUrl = `${origin(env.SHORT_HOST)}/${code.id}`
            const name = code.name || 'Untitled code'
            return (
              <li data-id={code.id} data-short={shortUrl} data-url={code.url} data-name={code.name}>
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
      <dialog id="delete" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this code?</h2>
        <p>Anyone who scans this printed code will see an error. This cannot be undone.</p>
        <p class="error" role="alert"></p>
        <div class="row"><button class="danger" data-confirm>Delete code</button><button class="quiet" data-close>Keep it</button></div>
      </dialog>
    </Layout>,
  )
}
