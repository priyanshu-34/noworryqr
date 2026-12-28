import { type Env, origin } from '../config/env'
import { Layout, page } from './layout'

const MESSAGES = {
  notFound: ['This code does not work', 'It was deleted, or the link was typed wrongly. Ask the person who shared it for a new one.'],
  blocked: ['This code is blocked', 'Its link was found to be unsafe, so we stopped it to protect you. Do not enter passwords or card details on a page you reached from it.'],
  tryAgain: ['Something went wrong', 'This is a problem on our side. Please try again in a minute.'],
  pageNotFound: ['Page not found', 'There is nothing at this address.'],
  loginFailed: ['Sign in did not work', 'Please try again. If you waited a long time on the Google page, the sign in expired.'],
  reported: ['Thank you', 'We received your report and will review the code.'],
}

export function messagePage(env: Env, kind: keyof typeof MESSAGES) {
  const [title, text] = MESSAGES[kind]
  const forScanner = kind === 'notFound' || kind === 'blocked'
  return page(
    <Layout env={env} title={title!} description={text!} plain={forScanner}>
      <section class="text">
        <h1>{title}</h1>
        <p>{text}</p>
        <p><a href={`${origin(env.APP_HOST)}/`}>Go to {env.APP_NAME}</a></p>
      </section>
    </Layout>,
  )
}
