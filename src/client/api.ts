const ERRORS: Record<string, string> = {
  invalid: 'This does not look like a web link. Try something like myshop.com/menu.',
  scheme: 'Only web links that start with http or https work here.',
  shortener: 'Please use the full link, not one from a link shortener. We cannot check where those lead.',
  own: 'This is already one of our links. Please use the page you want people to see.',
  too_long: 'This link is too long. The limit is 2,048 characters.',
  unsafe: 'Google lists this link as unsafe, so we cannot use it.',
  check_failed: 'We could not check this link right now. Please try again in a minute.',
  bot: 'The bot check did not pass. Please try again.',
  too_many: 'That is a lot of changes in a short time. Please try again later.',
  limit: 'You have used all your free editable codes. Delete one to make another.',
  login_required: 'Please sign in again.',
  not_found: 'This code no longer exists. Reload the page.',
  no_check: 'The bot check did not load. An ad blocker may be stopping it. Turn it off for this page and try again.',
}
export const errorText = (code: string) => ERRORS[code] ?? 'Something went wrong. Please try again.'

export async function api(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(path, {
    method,
    ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => null)
  const data: any = await res?.json().catch(() => null)
  if (!res?.ok) throw new Error(data?.error ?? 'server')
  return data
}
