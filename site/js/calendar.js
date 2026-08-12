// Pure date helpers and day-level availability. Dates are 'YYYY-MM-DD' strings
// interpreted in local time. The Develeap TLV week starts on Sunday.
import { canBook } from './booking-engine.js?v=g6'

export function isoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISO(str) {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(str, n) {
  const d = parseISO(str)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

export function startOfWeek(str, weekStartsOn = 0) {
  const offset = (parseISO(str).getDay() - weekStartsOn + 7) % 7
  return addDays(str, -offset)
}

export function weekDays(str, weekStartsOn = 0) {
  const start = startOfWeek(str, weekStartsOn)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function shiftWeek(str, n) {
  return addDays(str, n * 7)
}

// 'free' (no bookings), 'partial' (some hours taken), or 'full' (no hours left).
export function dayStatus(bookings, spotId, date, hourlySlots) {
  const freeHours = hourlySlots.filter(
    (slot) => canBook(bookings, { roomId: spotId, date, start: slot.start, end: slot.end }).ok,
  ).length
  if (freeHours === 0) return 'full'
  if (freeHours === hourlySlots.length) return 'free'
  return 'partial'
}

// Book Now: the first fully-free, non-blocked desk for a day (never the
// meeting room — that's booked as a whole, not a single seat).
export function firstFreeDesk(spots, bookings, date, hourlySlots, blocked = new Set()) {
  return (
    spots.find(
      (s) =>
        s.kind !== 'meeting' &&
        !blocked.has(s.id) &&
        dayStatus(bookings, s.id, date, hourlySlots) === 'free',
    ) ?? null
  )
}
