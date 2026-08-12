import { describe, it, expect } from 'vitest'
import { OFFICE, roomById, pickRoomFromQuery, isRoomBusyAt } from '../../site/js/office.js'

describe('OFFICE — Develeap TLV layout', () => {
  it('is named Develeap TLV', () => {
    expect(OFFICE.name).toBe('Develeap TLV')
  })

  it('contains the ten rooms from the floorplan', () => {
    const ids = OFFICE.rooms.map((r) => r.id)
    expect(ids).toEqual(
      expect.arrayContaining(['205', '206', '207', '208', '209', '210', '211', '212', '213', '214']),
    )
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every room has a label, kind, capacity and drawable rect', () => {
    for (const room of OFFICE.rooms) {
      expect(room.label).toBeTruthy()
      expect(['office', 'team', 'meeting', 'focus', 'hotdesk']).toContain(room.kind)
      expect(room.capacity).toBeGreaterThan(0)
      const { x, y, w, h } = room.rect
      for (const n of [x, y, w, h]) expect(Number.isFinite(n)).toBe(true)
      expect(room.rect.w).toBeGreaterThan(0)
      expect(room.rect.h).toBeGreaterThan(0)
    }
  })

  it('room 212 is the round-table meeting room for 6', () => {
    const r = roomById('212')
    expect(r.kind).toBe('meeting')
    expect(r.capacity).toBe(6)
  })

  it('roomById returns null for unknown rooms', () => {
    expect(roomById('999')).toBeNull()
  })
})

describe('pickRoomFromQuery', () => {
  it('returns the room id from ?room= when it exists', () => {
    expect(pickRoomFromQuery('?room=212')).toBe('212')
  })

  it('falls back to the first room for unknown or missing ids', () => {
    const first = OFFICE.rooms[0].id
    expect(pickRoomFromQuery('?room=999')).toBe(first)
    expect(pickRoomFromQuery('')).toBe(first)
    expect(pickRoomFromQuery('?other=1')).toBe(first)
  })
})

describe('isRoomBusyAt', () => {
  const bookings = [
    { roomId: '212', date: '2026-06-11', start: '10:00', end: '11:00' },
    { roomId: '205', date: '2026-06-11', start: '14:00', end: '15:00' },
  ]

  it('is busy during a booking', () => {
    expect(isRoomBusyAt(bookings, '212', '2026-06-11', '10:30')).toBe(true)
    expect(isRoomBusyAt(bookings, '212', '2026-06-11', '10:00')).toBe(true)
  })

  it('is free outside bookings, at end time, other dates and other rooms', () => {
    expect(isRoomBusyAt(bookings, '212', '2026-06-11', '11:00')).toBe(false)
    expect(isRoomBusyAt(bookings, '212', '2026-06-12', '10:30')).toBe(false)
    expect(isRoomBusyAt(bookings, '206', '2026-06-11', '10:30')).toBe(false)
  })
})
