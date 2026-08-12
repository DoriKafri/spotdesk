import { describe, it, expect, beforeEach } from 'vitest'
import {
  generateSlots,
  isOverlapping,
  canBook,
  validateBooking,
  BookingStore,
} from '../../site/js/booking-engine.js'

describe('generateSlots', () => {
  it('generates half-hour slots across opening hours', () => {
    const slots = generateSlots('09:00', '12:00', 30)
    expect(slots).toHaveLength(6)
    expect(slots[0]).toEqual({ start: '09:00', end: '09:30' })
    expect(slots[5]).toEqual({ start: '11:30', end: '12:00' })
  })

  it('supports hour-long slots', () => {
    const slots = generateSlots('08:00', '18:00', 60)
    expect(slots).toHaveLength(10)
    expect(slots[9]).toEqual({ start: '17:00', end: '18:00' })
  })

  it('drops a trailing partial slot that would pass closing time', () => {
    const slots = generateSlots('09:00', '10:45', 30)
    expect(slots).toHaveLength(3)
    expect(slots.at(-1)).toEqual({ start: '10:00', end: '10:30' })
  })

  it('returns empty array when close is not after open', () => {
    expect(generateSlots('12:00', '09:00', 30)).toEqual([])
    expect(generateSlots('09:00', '09:00', 30)).toEqual([])
  })

  it('throws on non-positive duration', () => {
    expect(() => generateSlots('09:00', '17:00', 0)).toThrow()
    expect(() => generateSlots('09:00', '17:00', -15)).toThrow()
  })
})

describe('isOverlapping', () => {
  const slot = { start: '10:00', end: '11:00' }
  it('detects full containment and partial overlap', () => {
    expect(isOverlapping(slot, { start: '10:15', end: '10:45' })).toBe(true)
    expect(isOverlapping(slot, { start: '09:30', end: '10:30' })).toBe(true)
    expect(isOverlapping(slot, { start: '10:30', end: '11:30' })).toBe(true)
    expect(isOverlapping(slot, { start: '09:00', end: '12:00' })).toBe(true)
    expect(isOverlapping(slot, { start: '10:00', end: '11:00' })).toBe(true)
  })

  it('treats touching boundaries as NOT overlapping', () => {
    expect(isOverlapping(slot, { start: '09:00', end: '10:00' })).toBe(false)
    expect(isOverlapping(slot, { start: '11:00', end: '12:00' })).toBe(false)
  })

  it('is false for disjoint slots', () => {
    expect(isOverlapping(slot, { start: '13:00', end: '14:00' })).toBe(false)
  })
})

describe('canBook — never double-book', () => {
  const existing = [
    { roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' },
    { roomId: 'baltic', date: '2026-06-11', start: '09:00', end: '12:00' },
  ]

  it('rejects a conflicting booking in the same room on the same date', () => {
    const res = canBook(existing, { roomId: 'aurora', date: '2026-06-11', start: '10:30', end: '11:30' })
    expect(res.ok).toBe(false)
    expect(res.reason).toMatch(/already booked/i)
  })

  it('allows the same time in a different room', () => {
    expect(canBook(existing, { roomId: 'cedar', date: '2026-06-11', start: '10:00', end: '11:00' }).ok).toBe(true)
  })

  it('allows the same room at a non-overlapping time', () => {
    expect(canBook(existing, { roomId: 'aurora', date: '2026-06-11', start: '11:00', end: '12:00' }).ok).toBe(true)
  })

  it('allows the same room/time on a different date', () => {
    expect(canBook(existing, { roomId: 'aurora', date: '2026-06-12', start: '10:00', end: '11:00' }).ok).toBe(true)
  })
})

describe('validateBooking', () => {
  const valid = { name: 'Dori', roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' }

  it('accepts a complete booking', () => {
    expect(validateBooking(valid)).toEqual({ ok: true })
  })

  it.each([
    ['name', { ...valid, name: '  ' }],
    ['roomId', { ...valid, roomId: '' }],
    ['date', { ...valid, date: 'not-a-date' }],
  ])('rejects missing/invalid %s', (_field, booking) => {
    expect(validateBooking(booking).ok).toBe(false)
  })

  it('rejects end not after start', () => {
    expect(validateBooking({ ...valid, start: '11:00', end: '10:00' }).ok).toBe(false)
    expect(validateBooking({ ...valid, end: valid.start }).ok).toBe(false)
  })

  it('rejects malformed times', () => {
    expect(validateBooking({ ...valid, start: '25:99' }).ok).toBe(false)
  })
})

describe('BookingStore', () => {
  let store, memory

  beforeEach(() => {
    memory = new Map()
    store = new BookingStore({
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
    })
  })

  it('starts empty and persists added bookings', () => {
    expect(store.list()).toEqual([])
    const b = store.add({ name: 'Dori', roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' })
    expect(b.id).toBeTruthy()
    expect(store.list()).toHaveLength(1)
  })

  it('refuses to add a double-booking', () => {
    store.add({ name: 'A', roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' })
    expect(() =>
      store.add({ name: 'B', roomId: 'aurora', date: '2026-06-11', start: '10:30', end: '11:30' }),
    ).toThrow(/already booked/i)
    expect(store.list()).toHaveLength(1)
  })

  it('refuses an invalid booking', () => {
    expect(() => store.add({ name: '', roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' })).toThrow()
  })

  it('removes bookings by id and survives reload from storage', () => {
    const b = store.add({ name: 'Dori', roomId: 'aurora', date: '2026-06-11', start: '10:00', end: '11:00' })
    const reloaded = new BookingStore({
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
    })
    expect(reloaded.list()).toHaveLength(1)
    reloaded.remove(b.id)
    expect(reloaded.list()).toEqual([])
  })
})
