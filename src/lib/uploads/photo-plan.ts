// How photos are made small enough to send.
//
// A phone photo is 3 to 12 MB and hosts refuse a whole request over about
// 4.5 MB, so photos are redrawn smaller in the browser first. This file is
// the arithmetic only (no canvas, no DOM) so it can be tested directly;
// `shrink-photo.ts` does the drawing. The server checks everything again.

const MB = 1024 * 1024

/** Everything sent in one go. Leaves room under a 4.5 MB host limit for the words and form overhead. */
export const REQUEST_BUDGET_BYTES = 3.8 * MB

/** Past this, opening the photo at all can crash a phone's browser tab. */
export const MAX_ORIGINAL_BYTES = 60 * MB

export interface ShrinkStep {
  maxSide: number
  /** JPEG quality, 0 to 1. Ignored where the result has to stay a PNG. */
  quality: number
}

/** Best first. A set of photos only moves down when it doesn't fit. */
export const PHOTO_STEPS: ShrinkStep[] = [
  { maxSide: 2000, quality: 0.82 },
  { maxSide: 2000, quality: 0.7 },
  { maxSide: 1600, quality: 0.7 },
  { maxSide: 1600, quality: 0.58 },
  { maxSide: 1280, quality: 0.55 },
  { maxSide: 1000, quality: 0.5 },
]

/** A clear-background logo can't trade quality for size, only dimensions, so there are more of those. */
export const LOGO_STEPS: ShrinkStep[] = [
  { maxSide: 1600, quality: 0.9 },
  { maxSide: 1200, quality: 0.88 },
  { maxSide: 900, quality: 0.85 },
  { maxSide: 650, quality: 0.85 },
  { maxSide: 450, quality: 0.85 },
  { maxSide: 300, quality: 0.85 },
]

/** The size to draw at: same shape, longest side no more than `maxSide`, never enlarged. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export interface PlannedPhoto<Source, Output extends { size: number }> {
  source: Source
  step: number
  output: Output | null
}

export type EncodeStep<Source, Output> = (source: Source, step: ShrinkStep) => Promise<Output>

/**
 * Steps photos down until each one and the whole set fit. The biggest goes
 * first, so one busy photo doesn't cost the others their detail. Photos
 * already at a lower step stay there. False when even the last step is too
 * big; the photos are then as small as they get.
 */
export async function fitToBudget<Source, Output extends { size: number }>(
  photos: PlannedPhoto<Source, Output>[],
  options: { totalBytes: number; perPhotoBytes?: number; steps: ShrinkStep[]; encode: EncodeStep<Source, Output> }
): Promise<boolean> {
  const { totalBytes, perPhotoBytes = totalBytes, steps, encode } = options
  const last = steps.length - 1

  for (const photo of photos) {
    photo.output ??= await encode(photo.source, steps[photo.step])
    while (photo.output.size > perPhotoBytes && photo.step < last) {
      photo.step += 1
      photo.output = await encode(photo.source, steps[photo.step])
    }
    if (photo.output.size > perPhotoBytes) return false
  }

  const total = () => photos.reduce((sum, photo) => sum + (photo.output?.size ?? 0), 0)
  while (total() > totalBytes) {
    const next = photos
      .filter((photo) => photo.step < last)
      .sort((a, b) => (b.output?.size ?? 0) - (a.output?.size ?? 0))[0]
    if (!next) return false
    next.step += 1
    next.output = await encode(next.source, steps[next.step])
  }
  return true
}

/** iPhone photos (HEIC) as they arrive on other devices, where most browsers can't open them. */
export function looksLikeHeic(file: { name: string; type: string }): boolean {
  return /^image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)
}

/** Why a file can't be used before even trying to open it, in words for the person who chose it. */
export function refusePhoto(file: { name: string; type: string; size: number }): string | null {
  const name = shortName(file.name)
  if (file.size === 0) return `${name} is empty. Choose another photo.`
  if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) return `${name} is an SVG. Use a JPEG or PNG instead.`
  if (file.type && !file.type.startsWith('image/')) return `${name} isn’t a photo. Choose a JPEG, PNG or WebP image.`
  if (file.size > MAX_ORIGINAL_BYTES) return `${name} is too big to open here. Choose one under 60 MB.`
  return null
}

export function unreadablePhoto(file: { name: string; type: string }): string {
  const name = shortName(file.name)
  return looksLikeHeic(file)
    ? `${name} is an iPhone photo (HEIC) this browser can’t open. Save it as a JPEG, or add it from the iPhone itself.`
    : `${name} can’t be opened. Try another photo, or save it as a JPEG first.`
}

/** Which of the newly chosen photos there is room for, and what to say about the rest. */
export function takeWhatFits<T>(chosen: T[], alreadyAdded: number, max: number): { taken: T[]; message: string | null } {
  const room = Math.max(0, max - alreadyAdded)
  if (chosen.length <= room) return { taken: chosen, message: null }
  const limit = `You can add up to ${max} photo${max === 1 ? '' : 's'}.`
  return {
    taken: chosen.slice(0, room),
    message: room === 0 ? `${limit} Remove one to add another.` : `${limit} The rest were left out.`,
  }
}

/** The name sent with the redrawn photo, matching what it now is. */
export function renamedFor(name: string, type: 'image/jpeg' | 'image/png'): string {
  const base = name.replace(/\.[A-Za-z0-9]{1,5}$/, '') || 'photo'
  return `${base}.${type === 'image/png' ? 'png' : 'jpg'}`
}

function shortName(name: string): string {
  return name.length > 40 ? `${name.slice(0, 24)}…${name.slice(-12)}` : name || 'That file'
}
