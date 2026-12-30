import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { CURRENT_PATH_HEADER, pathOf, rememberPath } from './current-path'

describe('current path', () => {
  it('drops the framework’s own parameter and keeps the rest', () => {
    expect(pathOf(new URL('http://x.test/jobs?status=open&_rsc=1a2b'))).toBe('/jobs?status=open')
    expect(pathOf(new URL('http://x.test/jobs?_rsc=1a2b'))).toBe('/jobs')
  })

  it('replaces a value sent by the browser', () => {
    const request = new NextRequest('http://x.test/cart', { headers: { [CURRENT_PATH_HEADER]: 'https://evil.example' } })
    rememberPath(request)
    expect(request.headers.get(CURRENT_PATH_HEADER)).toBe('/cart')
  })
})
