// Simple client-side demo auth — validates credentials and keeps a session
// in injected storage (localStorage in the browser). No server, demo only.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MIN_PASSWORD = 6
const SESSION_KEY = 'spotdesk-session'

export function validateCredentials(email, password) {
  if (!EMAIL_RE.test(email ?? '')) {
    return { ok: false, reason: 'Please enter a valid email address.' }
  }
  if (!password || password.length < MIN_PASSWORD) {
    return { ok: false, reason: `Password must be at least ${MIN_PASSWORD} characters.` }
  }
  return { ok: true }
}

function displayName(email) {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ')
}

export class AuthStore {
  constructor(storage) {
    this.storage = storage
  }

  currentUser() {
    try {
      return JSON.parse(this.storage.getItem(SESSION_KEY))
    } catch {
      return null
    }
  }

  login(email, password) {
    const valid = validateCredentials(email, password)
    if (!valid.ok) throw new Error(valid.reason)
    const user = { email, name: displayName(email) }
    this.storage.setItem(SESSION_KEY, JSON.stringify(user))
    return user
  }

  logout() {
    this.storage.removeItem(SESSION_KEY)
  }
}
