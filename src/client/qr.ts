import QRCode from 'qrcode'

const QR = { errorCorrectionLevel: 'M', margin: 4 } as const

export async function draw(text: string, img: HTMLImageElement, png: HTMLAnchorElement, svg: HTMLAnchorElement) {
  img.src = png.href = await QRCode.toDataURL(text, { ...QR, width: 1024 })
  svg.href = URL.createObjectURL(new Blob([await QRCode.toString(text, { ...QR, type: 'svg' })], { type: 'image/svg+xml' }))
}
