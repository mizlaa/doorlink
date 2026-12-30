import { describe, expect, it } from 'vitest'
import { MAX_IMAGE_BYTES, readImageFiles } from './media'

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
const photo = (bytes: Uint8Array<ArrayBuffer> = JPEG) => new File([bytes], 'door.jpg', { type: 'image/jpeg' })

describe('readImageFiles', () => {
  it('ignores the empty file a form sends when nothing was chosen', async () => {
    expect(await readImageFiles([new File([], '')], 4)).toEqual({ ok: true, images: [] })
  })
  it('reads each photo by what it is, not what it is called', async () => {
    const result = await readImageFiles([photo(), photo()], 4)
    expect(result).toMatchObject({ ok: true, images: [{ type: 'image/jpeg' }, { type: 'image/jpeg' }] })
    expect(await readImageFiles([photo(), photo(new Uint8Array([1, 2, 3]))], 4)).toMatchObject({ ok: false })
  })
  it('refuses too many or too big rather than quietly dropping some', async () => {
    expect(await readImageFiles([photo(), photo(), photo()], 2)).toEqual({ ok: false, error: 'Add up to 2 photos at a time.' })
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1)
    big.set(JPEG)
    expect(await readImageFiles([photo(big)], 2)).toMatchObject({ ok: false })
  })
})
