import QRCode from 'qrcode'
import { type Design, MAX_LOGO, PLAIN } from '../lib/design'

const MARGIN = 4
const WIDTH = 1024
const LOGO = 256
// The frame's sides and its text band, as parts of the code's width.
const [SIDE, BAND] = [0.04, 0.2]

/** Turns a picture into a small square one that can be saved, so the user's file itself is never put in the code. */
export async function readLogo(file: File): Promise<string> {
  const picture = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = LOGO
  const scale = LOGO / Math.max(picture.width, picture.height)
  const [width, height] = [picture.width * scale, picture.height * scale]
  const context = canvas.getContext('2d')!
  context.drawImage(picture, (LOGO - width) / 2, (LOGO - height) / 2, width, height)
  // PNG is exact, but a photo is too large for it. Safari cannot make WebP and answers with a PNG.
  for (const logo of [canvas.toDataURL(), canvas.toDataURL('image/webp', 0.85)]) if (logo.length <= MAX_LOGO) return logo
  // JPEG has no see-through parts.
  context.globalCompositeOperation = 'destination-over'
  context.fillStyle = '#fff'
  context.fillRect(0, 0, LOGO, LOGO)
  const good = canvas.toDataURL('image/jpeg', 0.85)
  return good.length <= MAX_LOGO ? good : canvas.toDataURL('image/jpeg', 0.4)
}

/** Print programs do not all read WebP, so an SVG gets a PNG. */
function asPng(picture: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = picture.naturalWidth
  canvas.height = picture.naturalHeight
  canvas.getContext('2d')!.drawImage(picture, 0, 0)
  return canvas.toDataURL()
}

/** Draws the words as a picture, so they look the same in every print program and language. */
async function words(text: string, color: string, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  const font = (size: number) => `800 ${size}px Figtree, system-ui, sans-serif`
  const size = height * 0.62
  await document.fonts.load(font(size), text).catch(() => {})
  context.font = font(size)
  context.font = font(size * Math.min(1, (width * 0.92) / context.measureText(text).width))
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = color
  context.fillText(text, width / 2, height * 0.52)
  return canvas
}

/** Puts a border around the finished code, with the words under it. The code keeps its own light margin. */
async function addFrame(code: HTMLCanvasElement, svg: string, { dark, light }: Design, text: string) {
  const [side, band] = [Math.round(code.width * SIDE), Math.round(code.width * BAND)]
  const canvas = document.createElement('canvas')
  canvas.width = code.width + side * 2
  canvas.height = code.width + side + band
  const context = canvas.getContext('2d')!
  context.fillStyle = dark
  context.beginPath()
  context.roundRect(0, 0, canvas.width, canvas.height, side * 1.5)
  context.fill()
  context.drawImage(code, side, side)
  // Twice the size, so the words stay sharp in the SVG.
  const label = await words(text, light, code.width * 2, band * 2)
  context.drawImage(label, side, side + code.width, code.width, band)

  const squares = Number(/viewBox="0 0 (\d+)/.exec(svg)![1])
  const unit = squares / code.width
  const [width, height] = [canvas.width * unit, canvas.height * unit]
  svg = svg
    .replace(/viewBox="[^"]+"([^>]*)>/, `viewBox="${-side * unit} ${-side * unit} ${width} ${height}"$1>` +
      `<rect x="${-side * unit}" y="${-side * unit}" width="${width}" height="${height}" rx="${side * 1.5 * unit}" fill="${dark}" shape-rendering="geometricPrecision"/>`)
    .replace('</svg>', `<image xmlns:xlink="http://www.w3.org/1999/xlink" y="${squares}" width="${squares}" height="${band * unit}" xlink:href="${label.toDataURL()}"/></svg>`)
  return { canvas, svg }
}

async function render(text: string, design: Design) {
  const { dark, light, logo, frame } = design
  // A logo hides part of the code, so the code then carries more spare data.
  const options = { errorCorrectionLevel: logo ? 'H' : 'M', margin: MARGIN, color: { dark, light } } as const
  let canvas = document.createElement('canvas')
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
      `<image xmlns:xlink="http://www.w3.org/1999/xlink" x="${inner}" y="${inner}" width="${size}" height="${size}" xlink:href="${logo.startsWith('data:image/png') ? logo : asPng(picture)}"/></svg>`)
  }
  if (frame) ({ canvas, svg } = await addFrame(canvas, svg, design, frame))
  return { png: canvas.toDataURL(), svg }
}

const latest = new WeakMap<HTMLImageElement, number>()

type Links = { png: HTMLAnchorElement; svg: HTMLAnchorElement }

/** Shows the code and fills both download links. Only the newest call for an image counts. */
export async function draw(text: string, img: HTMLImageElement, design = PLAIN, links?: Links) {
  const turn = (latest.get(img) ?? 0) + 1
  latest.set(img, turn)
  const result = await render(text, design).catch((error: Error) => {
    if (!/too big/i.test(error.message)) throw error
    throw new Error(design.logo ? 'too_big_logo' : 'too_big')
  })
  if (latest.get(img) !== turn) return
  img.src = result.png
  if (!links) return
  const { png, svg } = links
  if (svg.href.startsWith('blob:')) URL.revokeObjectURL(svg.href)
  png.href = result.png
  svg.href = URL.createObjectURL(new Blob([result.svg], { type: 'image/svg+xml' }))
}
