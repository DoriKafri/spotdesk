import { describe, it, expect } from 'vitest'
import { OFFICE, roomFurniture } from '../../site/js/office.js'

const inside = (rect, room, margin = 2) =>
  rect.x >= room.rect.x + margin &&
  rect.y >= room.rect.y + margin &&
  rect.x + rect.w <= room.rect.x + room.rect.w - margin &&
  rect.y + rect.h <= room.rect.y + room.rect.h - margin

const rectsOverlap = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('roomFurniture — desks', () => {
  const deskRooms = OFFICE.rooms.filter((r) => r.kind !== 'meeting')

  it('gives every non-meeting room one desk per seat', () => {
    for (const room of deskRooms) {
      const { desks, chairs, table } = roomFurniture(room)
      expect(desks, room.id).toHaveLength(room.capacity)
      expect(chairs).toHaveLength(0)
      expect(table).toBeNull()
    }
  })

  it('keeps every desk inside its room', () => {
    for (const room of deskRooms) {
      for (const desk of roomFurniture(room).desks) {
        expect(inside(desk, room), `${room.id} desk at ${desk.x},${desk.y}`).toBe(true)
      }
    }
  })

  it('never overlaps desks within a room', () => {
    for (const room of deskRooms) {
      const desks = roomFurniture(room).desks
      for (let i = 0; i < desks.length; i++) {
        for (let j = i + 1; j < desks.length; j++) {
          expect(rectsOverlap(desks[i], desks[j]), `${room.id} desks ${i},${j}`).toBe(false)
        }
      }
    }
  })
})

describe('roomFurniture — meeting room 212', () => {
  const room = OFFICE.rooms.find((r) => r.id === '212')
  const { desks, chairs, table } = roomFurniture(room)

  it('has a round table inside the room and no desks', () => {
    expect(desks).toHaveLength(0)
    expect(table).not.toBeNull()
    expect(table.cx - table.r).toBeGreaterThan(room.rect.x)
    expect(table.cx + table.r).toBeLessThan(room.rect.x + room.rect.w)
    expect(table.cy - table.r).toBeGreaterThan(room.rect.y)
    expect(table.cy + table.r).toBeLessThan(room.rect.y + room.rect.h)
  })

  it('rings one chair per seat around the table, inside the room', () => {
    expect(chairs).toHaveLength(room.capacity)
    for (const chair of chairs) {
      const dist = Math.hypot(chair.cx - table.cx, chair.cy - table.cy)
      expect(dist).toBeGreaterThan(table.r)
      expect(dist).toBeLessThan(table.r + 30)
      expect(chair.cx - chair.r).toBeGreaterThan(room.rect.x)
      expect(chair.cx + chair.r).toBeLessThan(room.rect.x + room.rect.w)
      expect(chair.cy - chair.r).toBeGreaterThan(room.rect.y)
      expect(chair.cy + chair.r).toBeLessThan(room.rect.y + room.rect.h)
    }
  })
})
