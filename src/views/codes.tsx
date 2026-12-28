import { type Env, origin } from '../config/env'
import type { ListedCode } from '../db/codes'
import type { User } from '../db/users'
import { Layout, page } from './layout'

export function codesPage(env: Env, user: User, codes: ListedCode[], max: number) {
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return page(
    <Layout env={env} user={user} scripts title={`My codes | ${env.APP_NAME}`} description="Your QR codes">
      <section class="text wide">
        <h1>My codes</h1>
        <p class="soft">Signed in as {user.email}. {codes.length} of {max} editable codes used.</p>
        <p id="message" role="alert"></p>
        {codes.length === 0 && <p>You have no codes yet.</p>}
        {codes.length < max && <p><a class="button" href="/">Create a QR code</a></p>}
        <ul class="codes">
          {codes.map((code, i) => {
            const shortUrl = `${origin(env.SHORT_HOST)}/${code.id}`
            const name = code.name || 'Untitled code'
            return (
              <li data-id={code.id} data-short={shortUrl} data-url={code.url} data-name={code.name}>
                <img alt={`QR code for ${name}`} width="160" height="160" />
                <div>
                  <h2>{name}</h2>
                  <p>Goes to <span class="url">{code.url}</span></p>
                  <p class="soft">Code holds {shortUrl.replace(/^https?:\/\//, '')} · Made {day(code.created_at)}</p>
                  {code.status === 'blocked' && <p class="warn">This code is blocked because its link was unsafe. Email {env.CONTACT_EMAIL} if this is a mistake.</p>}
                  {i >= max && <p class="warn">This code keeps working, but only the first {max} codes in your account can be edited.</p>}
                  <details><summary>{code.scans} {code.scans === 1 ? 'scan' : 'scans'}</summary><div class="days"></div></details>
                  <div class="row">
                    {i < max && <button data-edit>Edit</button>}
                    <a class="button quiet" data-png download={`${code.id}.png`}>PNG</a>
                    <a class="button quiet" data-svg download={`${code.id}.svg`}>SVG</a>
                    <button class="quiet" data-delete>Delete</button>
                  </div>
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
