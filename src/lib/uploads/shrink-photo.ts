import { fitWithin, renamedFor, type ShrinkStep } from './photo-plan'

// Browser only: opens a photo and redraws it smaller. Redrawing also turns
// it the right way up for good and leaves behind the location a phone
// writes into its photos.

interface OpenPhoto {
  image: CanvasImageSource
  width: number
  height: number
  close: () => void
}

async function openPhoto(file: File): Promise<OpenPhoto> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
    } catch {
      // Some browsers open more formats through <img> than through createImageBitmap.
    }
  }
  const url = URL.createObjectURL(file)
  const image = new Image()
  try {
    image.src = url
    await image.decode()
    if (!image.naturalWidth) throw new Error('empty image')
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.imageSmoothingQuality = 'high'
  return { canvas, context }
}

/** Judged on a small copy: any see-through edge or background still shows there. */
function hasClearParts(photo: OpenPhoto): boolean {
  const size = fitWithin(photo.width, photo.height, 160)
  const { context } = canvasOf(size.width, size.height)
  context.drawImage(photo.image, 0, 0, size.width, size.height)
  const pixels = context.getImageData(0, 0, size.width, size.height).data
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 250) return true
  return false
}

function isTidyLogo(file: File): boolean {
  return (file.type === 'image/png' || file.type === 'image/jpeg') && file.size <= 400 * 1024
}

/**
 * One photo at one size and quality, as a new file. A logo with a clear
 * background stays a PNG; everything else becomes a JPEG. Throws when this
 * browser can't open the photo.
 */
export async function shrinkPhoto(file: File, step: ShrinkStep, keepTransparency: boolean): Promise<File> {
  const photo = await openPhoto(file)
  try {
    // A tidy logo is sent untouched: redrawing would only soften its edges.
    if (keepTransparency && isTidyLogo(file) && Math.max(photo.width, photo.height) <= step.maxSide) return file
    const clear = keepTransparency && file.type !== 'image/jpeg' && hasClearParts(photo)
    const type = clear ? 'image/png' : 'image/jpeg'
    const size = fitWithin(photo.width, photo.height, step.maxSide)
    const { canvas, context } = canvasOf(size.width, size.height)
    if (!clear) {
      // JPEG has no clear parts; without this they would come out black.
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, size.width, size.height)
    }
    context.drawImage(photo.image, 0, 0, size.width, size.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, step.quality))
    // Hands the memory back at once; phones run out of it across several photos.
    canvas.width = canvas.height = 0
    if (!blob) throw new Error('could not redraw')
    return new File([blob], renamedFor(file.name, type), { type, lastModified: file.lastModified })
  } finally {
    photo.close()
  }
}
