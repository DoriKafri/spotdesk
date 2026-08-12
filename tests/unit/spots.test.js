import { describe, it, expect } from 'vitest'
import { OFFICE, bookableSpots, spotById, pickSpotFromQuery } from '../../site/js/office.js'

describe('bookableSpots — per-desk booking', () => {
  const spots = bookableSpots()

  it('exposes one spot per desk plus the whole meeting room', () => {
    const deskCount = OFFICE.rooms
      .filter((r) => r.kind !== 'meeting')
      .reduce((sum, r) => sum + r.capacity, 0)
    expect(spots).toHaveLength(deskCount + 1)
    expect(deskCount).toBe(36)
  })

  it('has unique ids tied to their rooms', () => {
    expect(new Set(spots.map((s) => s.id)).size).toBe(spots.length)
    for (const spot of spots) {
      expect(OFFICE.rooms.some((r) => r.id === spot.roomId)).toBe(true)
    }
  })

  it('labels desks per room and number', () => {
    expect(spotById('205-1').label).toBe('Room 205 · Desk 1')
    expect(spotById('210-8').label).toBe('Room 210 · Desk 8')
  })

  it('books the meeting room as a whole, not per chair', () => {
    const meetingSpots = spots.filter((s) => s.roomId === '212')
    expect(meetingSpots).toHaveLength(1)
    expect(meetingSpots[0].id).toBe('212')
    expect(meetingSpots[0].label).toMatch(/whole room/i)
  })

  it('spotById returns null for unknown spots', () => {
    expect(spotById('205-99')).toBeNull()
    expect(spotById('999-1')).toBeNull()
  })
})

describe('pickSpotFromQuery', () => {
  const first = bookableSpots()[0].id

  it('returns the spot id from ?spot= when it exists', () => {
    expect(pickSpotFromQuery('?spot=206-3')).toBe('206-3')
    expect(pickSpotFromQuery('?spot=212')).toBe('212')
  })

  it('maps ?room= to the first spot of that room', () => {
    expect(pickSpotFromQuery('?room=210')).toBe('210-1')
    expect(pickSpotFromQuery('?room=212')).toBe('212')
  })

  it('falls back to the first spot for unknown or missing ids', () => {
    expect(pickSpotFromQuery('?spot=999-1')).toBe(first)
    expect(pickSpotFromQuery('?room=999')).toBe(first)
    expect(pickSpotFromQuery('')).toBe(first)
  })
})
