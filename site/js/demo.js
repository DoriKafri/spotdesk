import { slotPlan, canBook, BookingStore } from './booking-engine.js?v=g6'
import { AuthStore } from './auth.js?v=g6'
import { applyConfig, bookableSpotsFor, blockedSet, loadConfig } from './office.js?v=g6'

// Effective office reflects admin edits (names, capacities, blocks).
const config = loadConfig(window.localStorage)
const OFFICE = applyConfig(config)
const SPOTS = bookableSpotsFor(OFFICE, config.deskNames ?? {})
const blocked = blockedSet(config)
const spotById = (id) => SPOTS.find((s) => s.id === id) ?? null
const spotName = (id) => spotById(id)?.label ?? id

function pickSpotFromQuery(qs) {
  const params = new URLSearchParams(qs)
  const wanted = params.get('spot')
  if (spotById(wanted) && !blocked.has(wanted)) return wanted
  const room = OFFICE.rooms.find((r) => r.id === params.get('room'))
  const firstFree = SPOTS.find((s) => (!room || s.roomId === room.id) && !blocked.has(s.id))
  return firstFree?.id ?? SPOTS[0].id
}
const OPEN = '08:00'
const CLOSE = '18:00'
const SLOT_MIN = 60

const store = new BookingStore(window.localStorage)

const form = document.getElementById('booking-form')
const nameInput = document.getElementById('booker-name')
const dateInput = document.getElementById('booking-date')
const roomSelect = document.getElementById('room-select')
const slotGrid = document.getElementById('slot-grid')
const bookBtn = document.getElementById('book-btn')
const message = document.getElementById('form-message')
const agendaList = document.getElementById('agenda-list')
const clearBtn = document.getElementById('clear-demo')

let selectedSlot = null

// Populate the spot list — one entry per desk, grouped by room — and honour
// ?spot= / ?room= links from the floorplan.
for (const room of OFFICE.rooms) {
  const group = document.createElement('optgroup')
  group.label = room.label
  for (const spot of SPOTS.filter((s) => s.roomId === room.id)) {
    const option = document.createElement('option')
    option.value = spot.id
    const isBlocked = blocked.has(spot.id)
    option.textContent = isBlocked ? `${spot.label} (unavailable)` : spot.label
    option.disabled = isBlocked
    group.appendChild(option)
  }
  roomSelect.appendChild(group)
}
roomSelect.value = pickSpotFromQuery(window.location.search)

// Pre-fill the booker name from the demo login session, if any.
const sessionUser = new AuthStore(window.localStorage).currentUser()
if (sessionUser && !nameInput.value) nameInput.value = sessionUser.name

// Default date: today (local), or ?date= when arriving from the floorplan calendar.
const today = new Date()
const todayISO = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, '0'),
  String(today.getDate()).padStart(2, '0'),
].join('-')
const requestedDate = new URLSearchParams(window.location.search).get('date')
dateInput.value = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate ?? '') ? requestedDate : todayISO

function setMessage(text, kind) {
  message.textContent = text
  message.className = `form-message ${kind ?? ''}`
}

function renderSlots() {
  selectedSlot = null
  bookBtn.disabled = true
  slotGrid.innerHTML = ''
  const existing = store.list()
  const plan = slotPlan(spotById(roomSelect.value)?.kind, OPEN, CLOSE, SLOT_MIN)
  for (const slot of plan.slots) {
    const candidate = { roomId: roomSelect.value, date: dateInput.value, start: slot.start, end: slot.end }
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = slot.fullDay ? 'slot slot-fullday' : 'slot'
    btn.textContent = slot.fullDay ? `Full day ${slot.start}–${slot.end}` : `${slot.start}–${slot.end}`
    btn.dataset.start = slot.start
    const available = canBook(existing, candidate).ok
    btn.disabled = !available
    if (available) {
      const select = () => {
        slotGrid.querySelectorAll('.slot').forEach((s) => s.classList.remove('is-selected'))
        btn.classList.add('is-selected')
        selectedSlot = { start: slot.start, end: slot.end }
        bookBtn.disabled = false
      }
      btn.addEventListener('click', () => {
        select()
        setMessage('')
      })
      // Desk bookings default to the full day — preselect it.
      if (plan.defaultSlot && slot.start === plan.defaultSlot.start && slot.end === plan.defaultSlot.end) {
        select()
      }
    }
    slotGrid.appendChild(btn)
  }
}

function renderAgenda() {
  agendaList.innerHTML = ''
  const bookings = store.list().filter((b) => b.date === dateInput.value)
  if (bookings.length === 0) {
    const li = document.createElement('li')
    li.textContent = 'No bookings yet — the office is all yours.'
    agendaList.appendChild(li)
    return
  }
  for (const b of bookings.sort((a, z) => a.start.localeCompare(z.start))) {
    const li = document.createElement('li')
    const what = document.createElement('span')
    what.textContent = `${b.start}–${b.end} · ${spotName(b.roomId)} · ${b.name}`
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.className = 'btn btn-ghost'
    cancel.textContent = 'Cancel'
    cancel.addEventListener('click', () => {
      store.remove(b.id)
      refresh()
      setMessage('Booking cancelled.', 'ok')
    })
    li.append(what, cancel)
    agendaList.appendChild(li)
  }
}

function refresh() {
  renderSlots()
  renderAgenda()
}

form.addEventListener('submit', (e) => {
  e.preventDefault()
  if (!selectedSlot) {
    setMessage('Pick a slot first.', 'error')
    return
  }
  try {
    const booking = store.add({
      name: nameInput.value,
      roomId: roomSelect.value,
      date: dateInput.value,
      ...selectedSlot,
    })
    refresh()
    setMessage(
      `Booked! ${spotName(booking.roomId)} is yours ${booking.start}–${booking.end}.`,
      'ok',
    )
  } catch (err) {
    setMessage(err.message, 'error')
  }
})

roomSelect.addEventListener('change', refresh)
dateInput.addEventListener('change', refresh)
clearBtn.addEventListener('click', () => {
  store.clear()
  refresh()
  setMessage('Demo data cleared.', 'ok')
})

refresh()
