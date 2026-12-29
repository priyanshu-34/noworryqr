const ERRORS: Record<string, string> = {
  invalid: 'This does not look like a web link. Try something like myshop.com/menu.',
  scheme: 'Only web links that start with http or https work here.',
  shortener: 'Please use the full link, not one from a link shortener. We cannot check where those lead.',
  own: 'This is already one of our links. Please use the page you want people to see.',
  too_long: 'This link is too long. The limit is 2,048 characters.',
  unsafe: 'This website is on a list of unsafe sites, so we cannot use it.',
  check_failed: 'We could not check this link right now. Please try again in a minute.',
  bot: 'The bot check did not pass. Please try again.',
  too_many: 'That is a lot of changes in a short time. Please try again later.',
  limit: 'You have used all your free editable codes. Delete one to make another.',
  saved_full: 'Your account is full. Delete a fixed code in My codes to save another.',
  login_required: 'Please sign in again.',
  not_found: 'This code no longer exists. Reload the page.',
  wifi_name: 'Type the WiFi name exactly as it appears on a phone. The limit is 32 characters, or fewer in some languages.',
  wifi_password: 'A WiFi password has 8 to 63 letters, numbers or symbols. Please check it.',
  contact_name: 'Please add a first or last name.',
  phone: 'This does not look like a phone number.',
  email: 'This does not look like an email address.',
  website: 'This does not look like a web address. Try something like myshop.com.',
  whatsapp: 'Start with + and the country code, like +91 98765 43210.',
  too_big: 'This is too much text for one QR code. Please shorten it.',
  too_big_logo: 'This is too much text for a code with a logo. Shorten it, or remove the logo.',
  no_check: 'The bot check did not load. An ad blocker may be stopping it. Turn it off for this page and try again.',
}
export const errorText = (code: string) => ERRORS[code] ?? 'Something went wrong. Please try again.'

/** "keepalive" lets a request finish after the page is closed. */
export async function api(method: string, path: string, body?: unknown, keepalive = false): Promise<any> {
  const res = await fetch(path, {
    method,
    keepalive,
    ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => null)
  const data: any = await res?.json().catch(() => null)
  if (!res?.ok) throw new Error(data?.error ?? 'server')
  return data
}
