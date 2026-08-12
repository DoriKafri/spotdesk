import { describe, it, expect } from 'vitest'
import {
  isoDate,
  parseISO,
  addDays,
  startOfWeek,
  weekDays,
  shiftWeek,
  dayStatus,
} from '../../site/js/calendar.js'
import { generateSlots } from '../../site/js/booking-engine.js'

describe('date helpers', () => {
  it('isoDate / parseISO round-trip a local date', () => {
    expect(isoDate(new Date(2026, 5, 14))).toBe('2026-06-14')
    const d = parseISO('2026-06-14')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 5, 14])
  })

  it('addDays rolls over months and years', () => {
    expect(addDays('2026-06-14', 1)).toBe('2026-06-15')
    expect(addDays('2026-06-30', 1)).toBe('2026-07-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28') // 2026 is not a leap year
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('startOfWeek snaps to the preceding Sunday', () => {
    // 2026-06-14 is a Sunday.
    expect(startOfWeek('2026-06-14')).toBe('2026-06-14')
    expect(startOfWeek('2026-06-17')).toBe('2026-06-14') // Wednesday
    expect(startOfWeek('2026-06-20')).toBe('2026-06-14') // Saturday
  })

  it('weekDays returns the seven days of the week, Sunday first', () => {
    const days = weekDays('2026-06-17')
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2026-06-14')
    expect(days[6]).toBe('2026-06-20')
  })

  it('shiftWeek moves by whole weeks', () => {
    expect(shiftWeek('2026-06-14', 1)).toBe('2026-06-21')
    expect(shiftWeek('2026-06-14', -1)).toBe('2026-06-07')
  })
})

describe('dayStatus — whole-day availability for a spot', () => {
  const hourly = generateSlots('08:00', '18:00', 60)

  it('is free when the day has no bookings', () => {
    expect(dayStatus([], '205-1', '2026-06-14', hourly)).toBe('free')
  })

  it('is full when a full-day booking covers it', () => {
    const bookings = [{ roomId: '205-1', date: '2026-06-14', start: '08:00', end: '18:00' }]
    expect(dayStatus(bookings, '205-1', '2026-06-14', hourly)).toBe('full')
  })

  it('is partial when only some hours are booked', () => {
    const bookings = [{ roomId: '205-1', date: '2026-06-14', start: '09:00', end: '11:00' }]
    expect(dayStatus(bookings, '205-1', '2026-06-14', hourly)).toBe('partial')
  })

  it('ignores bookings for other spots or other days', () => {
    const bookings = [
      { roomId: '205-2', date: '2026-06-14', start: '08:00', end: '18:00' },
      { roomId: '205-1', date: '2026-06-15', start: '08:00', end: '18:00' },
    ]
    expect(dayStatus(bookings, '205-1', '2026-06-14', hourly)).toBe('free')
  })
})
