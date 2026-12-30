import { DataUtils } from 'three'

/** How much of the photo's own colour the sky keeps, so shade is only slightly cool. */
const SKY_COLOUR = 0.16
/** The ground: grey with a trace of warm paving, a little darker than the photo's sunlit grass. */
const GROUND = [0.92, 0.9, 0.87]
/** Half floats sort like integers: 0x4400 is 4.0. */
const BRIGHTEST = 0x4400

/**
 * Turns the park photo into neutral light. A customer picks a paint colour
 * from the 3D door, so the park's grass and deep blue sky must not tint it:
 * below the horizon becomes grey, above it keeps a hint of blue. Brightness
 * is otherwise kept, so reflections still have clouds and a tree line.
 *
 * The sun's own disc is hundreds of times brighter than the sky. The scene
 * has a real sun light, and left in, the disc's reflection sparkles along
 * every dark edge, so it is capped.
 *
 * `data` is half-float RGBA, top row first; changed in place.
 */
export function neutralise(data: Uint16Array, width: number, height: number) {
  const horizon = height / 2
  const soft = height * 0.02
  for (let y = 0; y < height; y++) {
    const below = Math.min(1, Math.max(0, (y + 0.5 - horizon + soft) / (soft * 2)))
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const rgb = [0, 1, 2].map((k) => DataUtils.fromHalfFloat(Math.min(data[i + k], BRIGHTEST)))
      const grey = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
      for (let k = 0; k < 3; k++) {
        const sky = grey + (rgb[k] - grey) * SKY_COLOUR
        data[i + k] = DataUtils.toHalfFloat(sky + (grey * GROUND[k] - sky) * below)
      }
    }
  }
}
