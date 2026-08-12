import { describe, it, expect, beforeEach } from 'vitest'
import { validateCredentials, AuthStore } from '../../site/js/auth.js'

describe('validateCredentials', () => {
  it('accepts a valid email and password', () => {
    expect(validateCredentials('dana@example.com', 'secret1')).toEqual({ ok: true })
  })

  it.each([
    ['missing email', '', 'secret1'],
    ['malformed email', 'not-an-email', 'secret1'],
    ['email without tld', 'dana@host', 'secret1'],
  ])('rejects %s', (_label, email, password) => {
    const res = validateCredentials(email, password)
    expect(res.ok).toBe(false)
    expect(res.reason).toMatch(/email/i)
  })

  it.each([
    ['missing password', 'dana@example.com', ''],
    ['short password', 'dana@example.com', '12345'],
  ])('rejects %s', (_label, email, password) => {
    const res = validateCredentials(email, password)
    expect(res.ok).toBe(false)
    expect(res.reason).toMatch(/password/i)
  })
})

describe('AuthStore', () => {
  let memory, auth

  const makeStore = () =>
    new AuthStore({
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    })

  beforeEach(() => {
    memory = new Map()
    auth = makeStore()
  })

  it('has no current user initially', () => {
    expect(auth.currentUser()).toBeNull()
  })

  it('login stores a session and derives a display name from the email', () => {
    const user = auth.login('dana.levi@example.com', 'secret1')
    expect(user.email).toBe('dana.levi@example.com')
    expect(user.name).toBe('Dana Levi')
    expect(auth.currentUser()).toEqual(user)
  })

  it('login throws on invalid credentials and stores nothing', () => {
    expect(() => auth.login('nope', 'secret1')).toThrow(/email/i)
    expect(() => auth.login('dana@example.com', '123')).toThrow(/password/i)
    expect(auth.currentUser()).toBeNull()
  })

  it('session persists across store instances', () => {
    auth.login('dana@example.com', 'secret1')
    expect(makeStore().currentUser()?.email).toBe('dana@example.com')
  })

  it('logout clears the session', () => {
    auth.login('dana@example.com', 'secret1')
    auth.logout()
    expect(auth.currentUser()).toBeNull()
    expect(makeStore().currentUser()).toBeNull()
  })
})
