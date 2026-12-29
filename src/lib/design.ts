/** How a code looks. The logo is a small picture written as text. */
export type Design = { dark: string; light: string; logo?: string; frame?: string }

export const PLAIN: Design = { dark: '#000000', light: '#ffffff' }
export const MAX_FRAME = 24
/** A design must fit in one request. See the body limit in src/app.ts. */
export const MAX_LOGO = 30_000

const COLOUR = /^#[0-9a-f]{6}$/
const LOGO = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/

export const isPlain = ({ dark, light, logo, frame }: Design) =>
  dark === PLAIN.dark && light === PLAIN.light && !logo && !frame

/** These values go into an SVG file, so anything unexpected is refused. */
export function parseDesign(input: Record<string, unknown>): Design | null {
  const { dark, light, logo, frame } = input
  if (typeof dark !== 'string' || !COLOUR.test(dark) || typeof light !== 'string' || !COLOUR.test(light)) return null
  if (logo !== undefined && (typeof logo !== 'string' || logo.length > MAX_LOGO || !LOGO.test(logo))) return null
  if (frame !== undefined && (typeof frame !== 'string' || frame.length > MAX_FRAME)) return null
  return { dark, light, ...(logo && { logo }), ...(frame && { frame }) }
}
