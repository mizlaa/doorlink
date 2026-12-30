import { describe, expect, it } from 'vitest'
import { contactMessageSchema, contactTopicLabel, replyHref } from './contact-message'

const good = { topic: 'privacy', name: ' Sam ', email: ' Sam@Example.test ', body: 'Please delete my phone number.' }

describe('a message from someone without an account', () => {
  it('tidies what was typed', () => {
    expect(contactMessageSchema.parse(good)).toEqual({ ...good, name: 'Sam', email: 'sam@example.test' })
  })
  it('needs an address to reply to, a topic from the list and something to act on', () => {
    for (const bad of [{ email: 'sam' }, { topic: 'free money' }, { name: ' ' }, { body: 'hi' }]) expect(contactMessageSchema.safeParse({ ...good, ...bad }).success).toBe(false)
  })
  it('names a topic it no longer knows as something else', () => {
    expect(contactTopicLabel('old')).toBe('Something else')
  })
  it('starts a reply only to the person who wrote', () => {
    const href = replyHref({ topic: 'other', email: 'a@b.test?bcc=all@c.test', body: 'One\nTwo' })
    expect(href).toMatch(/^mailto:a%40b\.test%3Fbcc%3Dall%40c\.test\?subject=/)
    expect(href).toContain(encodeURIComponent('> One\n> Two'))
  })
})
