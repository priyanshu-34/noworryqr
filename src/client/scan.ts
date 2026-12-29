// A separate file, loaded only when a code has to be read. See the build script in package.json.
const READER = '/reader.js'
const loadReader = () => import(READER) as Promise<typeof import('./reader')>

/** Draws a picture on a white square, at most "size" pixels wide, and looks for a code in it. */
async function readAt(picture: CanvasImageSource & { width: number; height: number }, size: number, blur: number, anyColour: boolean) {
  const { read } = await loadReader()
  const scale = Math.min(1, size / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(picture.height * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (blur) context.filter = `blur(${blur}px)`
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
  return read(data, width, height, { inversionAttempts: anyColour ? 'attemptBoth' : 'dontInvert' })?.data
}

/** Reads a photo or screenshot. Several sizes are tried, because the reader misses codes that are very large or small. */
export async function readPhoto(file: Blob): Promise<string | undefined> {
  const picture = await createImageBitmap(file)
  for (const size of [1000, 500, 1800]) {
    const text = await readAt(picture, size, 0, true)
    if (text) return text
  }
}

export type ScanTest = 'good' | 'hard' | 'fails'

/** Reads our own code twice: clearly, then small and blurred, like a camera that is far away. */
export async function testScan(img: HTMLImageElement, text: string): Promise<ScanTest> {
  // A copy, because the picture on the page can change while we read.
  const picture = new Image()
  picture.src = img.src
  await picture.decode()
  // Sizes are widths, so a frame's extra height does not make the code smaller.
  const tall = picture.height / picture.width
  if ((await readAt(picture, 600 * tall, 0, false)) !== text) return 'fails'
  return (await readAt(picture, 260 * tall, 0.8, false)) === text ? 'good' : 'hard'
}
