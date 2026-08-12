import { describe, it, expect } from 'vitest'
import { firstFreeDesk } from '../../site/js/calendar.js'
import { generateSlots } from '../../site/js/booking-engine.js'

const HOURLY = generateSlots('08:00', '18:00', 60)
const SPOTS = [
  { id: '205-1', roomId: '205', kind: 'office', label: 'Room 205 · Desk 1' },
  { id: '205-2', roomId: '205', kind: 'office', label: 'Room 205 · Desk 2' },
  { id: '212', roomId: '212', kind: 'meeting', label: 'Room 212 — whole room' },
  { id: '211-1', roomId: '211', kind: 'hotdesk', label: 'Room 211 · Desk 1' },
]

describe('firstFreeDesk — Book Now', () => {
  const date = '2026-06-15'

  it('returns the first fully-free desk in order', () => {
    expect(firstFreeDesk(SPOTS, [], date, HOURLY).id).toBe('205-1')
  })

  it('skips desks that are booked for the day', () => {
    const bookings = [{ roomId: '205-1', date, start: '08:00', end: '18:00' }]
    expect(firstFreeDesk(SPOTS, bookings, date, HOURLY).id).toBe('205-2')
  })

  it('skips a desk that is partially booked (not fully free)', () => {
    const bookings = [{ roomId: '205-1', date, start: '09:00', end: '10:00' }]
    expect(firstFreeDesk(SPOTS, bookings, date, HOURLY).id).toBe('205-2')
  })

  it('never returns the meeting room (it is not a desk/seat)', () => {
    const bookings = [
      { roomId: '205-1', date, start: '08:00', end: '18:00' },
      { roomId: '205-2', date, start: '08:00', end: '18:00' },
      { roomId: '211-1', date, start: '08:00', end: '18:00' },
    ]
    expect(firstFreeDesk(SPOTS, bookings, date, HOURLY)).toBeNull()
  })

  it('skips blocked desks', () => {
    expect(firstFreeDesk(SPOTS, [], date, HOURLY, new Set(['205-1'])).id).toBe('205-2')
  })

  it('returns null when every desk is taken or blocked', () => {
    const blocked = new Set(['205-1', '205-2', '211-1'])
    expect(firstFreeDesk(SPOTS, [], date, HOURLY, blocked)).toBeNull()
  })
})
