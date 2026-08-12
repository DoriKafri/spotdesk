import { describe, it, expect } from 'vitest'
import {
  OFFICE,
  applyConfig,
  bookableSpotsFor,
  roomFurniture,
  newRoomId,
  defaultRoom,
  KIND_LABELS,
} from '../../site/js/office.js'

describe('newRoomId — unique ids for added rooms', () => {
  it('avoids colliding with base room ids', () => {
    const id = newRoomId(OFFICE.rooms)
    expect(OFFICE.rooms.some((r) => r.id === id)).toBe(false)
  })

  it('increments past existing custom ids', () => {
    const rooms = [...OFFICE.rooms, { id: 'c1' }, { id: 'c2' }]
    expect(newRoomId(rooms)).toBe('c3')
  })
})

describe('defaultRoom — a sensible new room', () => {
  it('builds a room with the requested kind, centred in the office', () => {
    const room = defaultRoom('c1', 'community', OFFICE.viewBox)
    expect(room.id).toBe('c1')
    expect(room.kind).toBe('community')
    expect(room.capacity).toBeGreaterThan(0)
    expect(room.rect.w).toBeGreaterThan(0)
    expect(room.rect.h).toBeGreaterThan(0)
    // inside the office bounds
    expect(room.rect.x).toBeGreaterThanOrEqual(0)
    expect(room.rect.x + room.rect.w).toBeLessThanOrEqual(OFFICE.viewBox.w)
  })
})

describe('applyConfig — added & removed rooms', () => {
  it('appends rooms from config.addedRooms', () => {
    const extra = defaultRoom('c1', 'office', OFFICE.viewBox)
    const eff = applyConfig({ addedRooms: [extra] })
    expect(eff.rooms).toHaveLength(OFFICE.rooms.length + 1)
    expect(eff.rooms.find((r) => r.id === 'c1')).toBeTruthy()
  })

  it('drops rooms listed in config.removedRooms (base or added)', () => {
    const eff = applyConfig({ removedRooms: ['205'] })
    expect(eff.rooms.find((r) => r.id === '205')).toBeFalsy()
    expect(eff.rooms).toHaveLength(OFFICE.rooms.length - 1)
    // base office untouched
    expect(OFFICE.rooms.find((r) => r.id === '205')).toBeTruthy()
  })

  it('applies overrides (label, kind, shape, tableShape) to an added room', () => {
    const extra = defaultRoom('c1', 'office', OFFICE.viewBox)
    const eff = applyConfig({
      addedRooms: [extra],
      rooms: { c1: { label: 'Lounge', kind: 'community', tableShape: 'oval' } },
    })
    const r = eff.rooms.find((x) => x.id === 'c1')
    expect(r.label).toBe('Lounge')
    expect(r.kind).toBe('community')
    expect(r.tableShape).toBe('oval')
  })

  it('defaults shape to rect and tableShape to round', () => {
    const r = applyConfig({}).rooms.find((x) => x.id === '205')
    expect(r.shape).toBe('rect')
    expect(r.tableShape).toBe('round')
  })
})

describe('bookableSpotsFor — community tables book per seat', () => {
  const office = applyConfig({
    addedRooms: [{ ...defaultRoom('c1', 'community', OFFICE.viewBox), capacity: 5 }],
  })

  it('exposes one bookable seat per capacity, labelled as seats', () => {
    const seats = bookableSpotsFor(office).filter((s) => s.roomId === 'c1')
    expect(seats).toHaveLength(5)
    expect(seats[0].id).toBe('c1-1')
    expect(seats[0].label).toMatch(/seat 1/i)
  })

  it('still books the meeting room as a whole', () => {
    const meeting = bookableSpotsFor(office).filter((s) => s.roomId === '212')
    expect(meeting).toHaveLength(1)
  })
})

describe('roomFurniture — table shapes', () => {
  const make = (kind, tableShape, capacity = 6) =>
    applyConfig({
      addedRooms: [{ ...defaultRoom('c1', kind, OFFICE.viewBox), tableShape, capacity }],
    }).rooms.find((r) => r.id === 'c1')

  it('a community table has a shaped table and one bookable seat per capacity', () => {
    const room = make('community', 'square', 6)
    const { desks, table } = roomFurniture(room)
    expect(table).not.toBeNull()
    expect(table.shape).toBe('square')
    expect(desks).toHaveLength(6)
    // every seat is a chair, inside the room, ringed around the table
    for (const seat of desks) {
      expect(seat.shape).toBe('chair')
      const dist = Math.hypot(seat.cx - table.cx, seat.cy - table.cy)
      expect(dist).toBeGreaterThan(0)
      expect(seat.cx).toBeGreaterThan(room.rect.x)
      expect(seat.cx).toBeLessThan(room.rect.x + room.rect.w)
      expect(seat.cy).toBeGreaterThan(room.rect.y)
      expect(seat.cy).toBeLessThan(room.rect.y + room.rect.h)
    }
  })

  it('oval tables report unequal radii', () => {
    const { table } = roomFurniture(make('community', 'oval', 6))
    expect(table.shape).toBe('oval')
    expect(table.rx).not.toBe(table.ry)
  })

  it('round tables keep the legacy .r radius for the meeting room', () => {
    const room = make('meeting', 'round', 6)
    const { desks, chairs, table } = roomFurniture(room)
    expect(desks).toHaveLength(0) // meeting books whole-room, no per-seat desks
    expect(chairs).toHaveLength(6)
    expect(table.shape).toBe('round')
    expect(table.r).toBe(table.rx)
    expect(table.rx).toBe(table.ry)
  })
})

describe('KIND_LABELS', () => {
  it('names the community table kind', () => {
    expect(KIND_LABELS.community).toBeTruthy()
  })
})

describe('roomFurniture — manual desk position & rotation', () => {
  const room = applyConfig({}).rooms.find((r) => r.id === '205') // office, capacity 3

  it('tags every desk with its spot id and a default rotation of 0', () => {
    const { desks } = roomFurniture(room)
    expect(desks[0].id).toBe('205-1')
    expect(desks[1].id).toBe('205-2')
    expect(desks.every((d) => d.rot === 0)).toBe(true)
  })

  it('overrides a desk position by spot id, leaving others on the grid', () => {
    const def = roomFurniture(room).desks
    const { desks } = roomFurniture(room, { '205-2': { x: 120, y: 88 } })
    expect(desks[1].x).toBe(120)
    expect(desks[1].y).toBe(88)
    expect(desks[0].x).toBe(def[0].x) // untouched
  })

  it('overrides rotation, keeping the computed position for a rot-only override', () => {
    const def = roomFurniture(room).desks[0]
    const { desks } = roomFurniture(room, { '205-1': { rot: 90 } })
    expect(desks[0].rot).toBe(90)
    expect(desks[0].x).toBe(def.x)
    expect(desks[0].y).toBe(def.y)
  })

  it('moves a community seat centre when its position is overridden', () => {
    const office = applyConfig({
      addedRooms: [{ ...defaultRoom('c1', 'community', OFFICE.viewBox), capacity: 4 }],
    })
    const community = office.rooms.find((r) => r.id === 'c1')
    const { desks } = roomFurniture(community, { 'c1-1': { x: 300, y: 200 } })
    expect(desks[0].x).toBe(300)
    expect(desks[0].cx).toBe(300 + desks[0].r)
    expect(desks[0].cy).toBe(200 + desks[0].r)
  })
})
