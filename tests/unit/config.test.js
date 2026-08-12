import { describe, it, expect } from 'vitest'
import { OFFICE, applyConfig, bookableSpotsFor, blockedSet } from '../../site/js/office.js'

describe('applyConfig — admin overrides on the base office', () => {
  it('returns the base office unchanged for an empty config', () => {
    const eff = applyConfig({})
    expect(eff.name).toBe(OFFICE.name)
    expect(eff.rooms).toHaveLength(OFFICE.rooms.length)
    expect(eff.rooms[0].label).toBe(OFFICE.rooms[0].label)
  })

  it('overrides the office name', () => {
    expect(applyConfig({ officeName: 'Develeap HQ' }).name).toBe('Develeap HQ')
  })

  it('overrides a room label, capacity and position without mutating the base', () => {
    const eff = applyConfig({ rooms: { '205': { label: 'CEO Office', capacity: 1, rect: { x: 999 } } } })
    const r = eff.rooms.find((x) => x.id === '205')
    expect(r.label).toBe('CEO Office')
    expect(r.capacity).toBe(1)
    expect(r.rect.x).toBe(999)
    expect(r.rect.y).toBe(OFFICE.rooms.find((x) => x.id === '205').rect.y) // untouched
    // base office is not mutated
    expect(OFFICE.rooms.find((x) => x.id === '205').label).toBe('Room 205')
  })
})

describe('bookableSpotsFor — config-aware spots', () => {
  it('reflects an overridden capacity in the desk count', () => {
    const eff = applyConfig({ rooms: { '205': { capacity: 5 } } })
    const spots = bookableSpotsFor(eff).filter((s) => s.roomId === '205')
    expect(spots).toHaveLength(5)
  })

  it('applies custom desk and room names', () => {
    const eff = applyConfig({ rooms: { '205': { label: 'Studio' } } })
    const spots = bookableSpotsFor(eff, { '205-1': "Dana's desk" })
    expect(spots.find((s) => s.id === '205-1').label).toBe("Dana's desk")
    expect(spots.find((s) => s.id === '205-2').label).toBe('Studio · Desk 2')
  })
})

describe('blockedSet', () => {
  it('builds a Set of blocked spot ids, empty by default', () => {
    expect(blockedSet({}).size).toBe(0)
    const s = blockedSet({ blocked: ['205-1', '210-3'] })
    expect(s.has('205-1')).toBe(true)
    expect(s.has('210-3')).toBe(true)
    expect(s.has('205-2')).toBe(false)
  })
})
