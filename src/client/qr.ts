import QRCode from 'qrcode'

export type Design = { dark: string; light: string; logo?: string }

const PLAIN: Design = { dark: '#000000', light: '#ffffff' }
const MARGIN = 4
const WIDTH = 1024
const LOGO = 256

/** Turns a picture into a small square PNG, so the user's file itself is never put in the code. */
export async function readLogo(file: File): Promise<string> {
  const picture = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = LOGO
  const scale = LOGO / Math.max(picture.width, picture.height)
  const [width, height] = [picture.width * scale, picture.height * scale]
  canvas.getContext('2d')!.drawImage(picture, (LOGO - width) / 2, (LOGO - height) / 2, width, height)
  return canvas.toDataURL()
}

async function render(text: string, { dark, light, logo }: Design) {
  // A logo hides part of the code, so the code then carries more spare data.
  const options = { errorCorrectionLevel: logo ? 'H' : 'M', margin: MARGIN, color: { dark, light } } as const
  const canvas = document.createElement('canvas')
  await QRCode.toCanvas(canvas, text, { ...options, width: WIDTH })
  let svg = await QRCode.toString(text, { ...options, type: 'svg' })
  if (logo) {
    const modules = QRCode.create(text, options).modules.size
    // An odd number of squares sits exactly in the centre.
    const box = Math.floor((modules * 0.26 - 1) / 2) * 2 + 1
    const start = MARGIN + (modules - box) / 2
    const [inner, size] = [start + 0.5, box - 1]
    const picture = new Image()
    picture.src = logo
    await picture.decode()
    const context = canvas.getContext('2d')!
    const scale = canvas.width / (modules + MARGIN * 2)
    context.fillStyle = light
    // Whole pixels, so no thin line of the code is left at the edge.
    const [from, to] = [Math.ceil(start * scale), Math.ceil((start + box) * scale)]
    context.fillRect(from, from, to - from, to - from)
    context.drawImage(picture, inner * scale, inner * scale, size * scale, size * scale)
    // Older print programs only understand xlink:href.
    svg = svg.replace('</svg>',
      `<rect x="${start}" y="${start}" width="${box}" height="${box}" fill="${light}"/>` +
      `<image xmlns:xlink="http://www.w3.org/1999/xlink" x="${inner}" y="${inner}" width="${size}" height="${size}" xlink:href="${logo}"/></svg>`)
  }
  return { png: canvas.toDataURL(), svg }
}

const latest = new WeakMap<HTMLImageElement, number>()

/** Shows the code and fills both download links. Only the newest call for an image counts. */
export async function draw(text: string, img: HTMLImageElement, png: HTMLAnchorElement, svg: HTMLAnchorElement, design = PLAIN) {
  const turn = (latest.get(img) ?? 0) + 1
  latest.set(img, turn)
  const result = await render(text, design).catch((error: Error) => {
    if (!/too big/i.test(error.message)) throw error
    throw new Error(design.logo ? 'too_big_logo' : 'too_big')
  })
  if (latest.get(img) !== turn) return
  if (svg.href.startsWith('blob:')) URL.revokeObjectURL(svg.href)
  img.src = png.href = result.png
  svg.href = URL.createObjectURL(new Blob([result.svg], { type: 'image/svg+xml' }))
}
