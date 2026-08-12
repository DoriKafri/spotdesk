import { BookingStore, generateSlots } from './booking-engine.js?v=g6'
import { applyConfig, bookableSpotsFor, blockedSet, loadConfig } from './office.js?v=g6'
import { firstFreeDesk, dayStatus, isoDate } from './calendar.js?v=g6'
import { AuthStore } from './auth.js?v=g6'

const store = new BookingStore(window.localStorage)
const config = loadConfig(window.localStorage)
const OFFICE = applyConfig(config)
const SPOTS = bookableSpotsFor(OFFICE, config.deskNames ?? {})
const blocked = blockedSet(config)
const HOURLY = generateSlots('08:00', '18:00', 60)
const today = isoDate(new Date())

const nameInput = document.getElementById('booknow-name')
const btn = document.getElementById('book-now-btn')
const result = document.getElementById('booknow-result')
const freeLine = document.getElementById('booknow-free')

const sessionUser = new AuthStore(window.localStorage).currentUser()
if (sessionUser) nameInput.value = sessionUser.name

function deskSpots() {
  return SPOTS.filter((s) => s.kind !== 'meeting')
}

function freeCount() {
  return deskSpots().filter(
    (s) => !blocked.has(s.id) && dayStatus(store.list(), s.id, today, HOURLY) === 'free',
  ).length
}

function refreshFreeLine() {
  const n = freeCount()
  const total = deskSpots().length
  freeLine.textContent = n > 0 ? `${n} of ${total} desks free today` : 'No free desks today'
}

btn.addEventListener('click', () => {
  const name = nameInput.value.trim()
  if (!name) {
    result.textContent = 'Please enter your name first.'
    result.className = 'booknow-result error'
    nameInput.focus()
    return
  }
  const spot = firstFreeDesk(SPOTS, store.list(), today, HOURLY, blocked)
  if (!spot) {
    result.innerHTML = 'Sorry, every desk is taken today. Try the <a href="floorplan.html">floorplan</a> for another day.'
    result.className = 'booknow-result error'
    return
  }
  store.add({ name, roomId: spot.id, date: today, start: '08:00', end: '18:00' })
  result.innerHTML =
    `🎉 You're booked! <strong>${spot.label}</strong> is yours all day. ` +
    `<a href="floorplan.html?date=${today}">See it on the floorplan →</a>`
  result.className = 'booknow-result ok'
  refreshFreeLine()
})

refreshFreeLine()
