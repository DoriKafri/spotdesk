import { describe, it, expect } from 'vitest'
import { slotPlan, generateSlots } from '../../site/js/booking-engine.js'

describe('slotPlan — desk kinds default to a full day', () => {
  it.each(['office', 'team', 'focus', 'hotdesk'])('%s gets a full-day slot first, preselected', (kind) => {
    const plan = slotPlan(kind, '08:00', '18:00', 60)
    expect(plan.slots[0]).toEqual({ start: '08:00', end: '18:00', fullDay: true })
    expect(plan.defaultSlot).toEqual(plan.slots[0])
  })

  it('still offers the hourly slots after the full-day option', () => {
    const plan = slotPlan('office', '08:00', '18:00', 60)
    expect(plan.slots.slice(1)).toEqual(generateSlots('08:00', '18:00', 60))
  })
})

describe('slotPlan — meeting rooms stay hourly', () => {
  const plan = slotPlan('meeting', '08:00', '18:00', 60)

  it('offers only the hourly slots, no full-day option', () => {
    expect(plan.slots).toEqual(generateSlots('08:00', '18:00', 60))
    expect(plan.slots.some((s) => s.fullDay)).toBe(false)
  })

  it('has no preselected default', () => {
    expect(plan.defaultSlot).toBeNull()
  })
})
