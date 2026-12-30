import { describe, expect, it } from 'vitest'
import { safeNextPath, signInPath } from './safe-next'

describe('safeNextPath', () => {
  it('keeps a path on this site, query and all', () => {
    expect(safeNextPath('/quote?spec=%7B%7D')).toBe('/quote?spec=%7B%7D')
  })

  it('refuses anything that could leave the site', () => {
    for (const value of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'quote',
      '/x\nSet-Cookie',
      null,
    ]) {
      expect(safeNextPath(value)).toBe('/')
    }
  })
})

describe('safeNextPath against tricks a browser would follow', () => {
  it('refuses backslashes and hidden characters that turn a path into another site', () => {
    for (const value of ['/\\evil.example', '/\t/evil.example', '/\n/evil.example', 'https://evil.example', 'javascript:alert(1)']) {
      expect(safeNextPath(value)).toBe('/')
    }
  })
})

describe('signInPath', () => {
  it('carries the page to come back to, query and all', () => {
    expect(signInPath('/quotes/DL-1?tab=files&x=a b')).toBe('/sign-in?next=%2Fquotes%2FDL-1%3Ftab%3Dfiles%26x%3Da%20b')
  })

  it('leaves out anything pointless or unsafe', () => {
    for (const value of [null, '/', '//evil.example', '/sign-in?next=/a', '/register', '/forgot-password']) {
      expect(signInPath(value)).toBe('/sign-in')
    }
    expect(signInPath('/registered')).toContain('next=')
  })
})
