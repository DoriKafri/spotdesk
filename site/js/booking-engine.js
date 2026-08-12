// Pure booking logic — no DOM, no globals. Times are "HH:MM" strings,
// dates are "YYYY-MM-DD" strings; comparisons work lexicographically.

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

function toMinutes(time) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function toTime(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${h}:${m}`
}

export function generateSlots(open, close, durationMin) {
  if (!Number.isFinite(durationMin) || durationMin <= 0) {
    throw new Error('Slot duration must be a positive number of minutes.')
  }
  const slots = []
  const end = toMinutes(close)
  for (let t = toMinutes(open); t + durationMin <= end; t += durationMin) {
    slots.push({ start: toTime(t), end: toTime(t + durationMin) })
  }
  return slots
}

// Desks default to a full-day booking; shorter hourly slots remain available.
// Meeting rooms are booked by the hour with no preselected default.
export function slotPlan(kind, open, close, durationMin) {
  const hourly = generateSlots(open, close, durationMin)
  if (kind === 'meeting') return { slots: hourly, defaultSlot: null }
  const fullDay = { start: open, end: close, fullDay: true }
  return { slots: [fullDay, ...hourly], defaultSlot: fullDay }
}

export function isOverlapping(a, b) {
  return toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end)
}

export function canBook(existing, candidate) {
  const conflict = existing.find(
    (b) =>
      b.roomId === candidate.roomId &&
      b.date === candidate.date &&
      isOverlapping(b, candidate),
  )
  if (conflict) {
    return {
      ok: false,
      reason: `This spot is already booked ${conflict.start}–${conflict.end}.`,
    }
  }
  return { ok: true }
}

export function validateBooking(b) {
  if (!b.name || !b.name.trim()) return { ok: false, reason: 'Please enter your name.' }
  if (!b.roomId) return { ok: false, reason: 'Please choose a spot.' }
  if (!DATE_RE.test(b.date ?? '')) return { ok: false, reason: 'Please pick a valid date.' }
  if (!TIME_RE.test(b.start ?? '') || !TIME_RE.test(b.end ?? '')) {
    return { ok: false, reason: 'Times must be in HH:MM format.' }
  }
  if (toMinutes(b.end) <= toMinutes(b.start)) {
    return { ok: false, reason: 'End time must be after start time.' }
  }
  return { ok: true }
}

const STORAGE_KEY = 'spotdesk-bookings'

export class BookingStore {
  constructor(storage) {
    this.storage = storage
  }

  list() {
    try {
      return JSON.parse(this.storage.getItem(STORAGE_KEY)) ?? []
    } catch {
      return []
    }
  }

  add(booking) {
    const valid = validateBooking(booking)
    if (!valid.ok) throw new Error(valid.reason)
    const allowed = canBook(this.list(), booking)
    if (!allowed.ok) throw new Error(allowed.reason)
    const saved = { ...booking, name: booking.name.trim(), id: crypto.randomUUID() }
    this.#write([...this.list(), saved])
    return saved
  }

  remove(id) {
    this.#write(this.list().filter((b) => b.id !== id))
  }

  clear() {
    this.#write([])
  }

  #write(bookings) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(bookings))
  }
}
