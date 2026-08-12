import { KIND_LABELS, roomFurniture, applyConfig, bookableSpotsFor, blockedSet, loadConfig } from './office.js?v=g6'
import { BookingStore, generateSlots } from './booking-engine.js?v=g6'
import { isoDate, parseISO, addDays, weekDays, shiftWeek, dayStatus } from './calendar.js?v=g6'

const SVG_NS = 'http://www.w3.org/2000/svg'
const store = new BookingStore(window.localStorage)
const HOURLY = generateSlots('08:00', '18:00', 60)

// Effective office reflects any admin edits (names, capacities, layout, blocks).
const config = loadConfig(window.localStorage)
const OFFICE = applyConfig(config)
const SPOTS = bookableSpotsFor(OFFICE, config.deskNames ?? {})
const blocked = blockedSet(config)
const deskLayout = config.deskLayout ?? {}

const today = isoDate(new Date())
// Honour ?date= so links from the booking demo land on the right day.
const requested = new URLSearchParams(window.location.search).get('date')
let selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(requested ?? '') ? requested : today

const svg = document.getElementById('floorplan')
svg.setAttribute('viewBox', `0 0 ${OFFICE.viewBox.w} ${OFFICE.viewBox.h}`)
const calCurrent = document.getElementById('cal-current')
const calWeek = document.getElementById('cal-week')
const index = document.getElementById('room-index')
const officeName = document.querySelector('[data-testid="office-name"]')
if (officeName) officeName.textContent = `${OFFICE.name} office`

const roomSpots = (roomId) => SPOTS.filter((s) => s.roomId === roomId)
const spotStatus = (spotId) =>
  blocked.has(spotId) ? 'blocked' : dayStatus(store.list(), spotId, selectedDate, HOURLY)

function el(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  parent.appendChild(node)
  return node
}

// Concise room-kind names for the compact cards (the list below uses full names).
const SHORT_KIND = { office: 'Office', team: 'Team room', meeting: 'Meeting room', focus: 'Booth', hotdesk: 'Hot desks', community: 'Community table' }

// Guarantee SVG text never overflows its card: condense it to fit if needed.
function fitText(node, maxWidth) {
  if (node.getComputedTextLength() > maxWidth) {
    node.setAttribute('textLength', maxWidth)
    node.setAttribute('lengthAdjust', 'spacingAndGlyphs')
  }
}

const DAY_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
const WEEKDAY_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const fmtDay = (date) => DAY_FMT.format(parseISO(date))

function go(open, e) {
  if (e) e.stopPropagation()
  window.location.href = `${open}&date=${selectedDate}`
}

function renderPlan() {
  svg.replaceChildren()
  // Soft card shadow for the room cards (Apple-style elevation).
  const defs = el('defs', {}, svg)
  const filter = el('filter', { id: 'cardShadow', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs)
  el('feDropShadow', { dx: 0, dy: 3, stdDeviation: 7, 'flood-color': '#000000', 'flood-opacity': 0.08 }, filter)
  el('rect', { x: 20, y: 10, width: OFFICE.viewBox.w - 40, height: OFFICE.viewBox.h - 20, rx: 24, class: 'plan-floor' }, svg)

  for (const area of OFFICE.commons) {
    const { x, y, w, h } = area.rect
    el('rect', { x, y, width: w, height: h, class: 'plan-common' }, svg)
    el('text', { x: x + w / 2, y: y + h / 2, class: 'plan-label plan-label-common' }, svg).textContent = area.label
  }

  for (const room of OFFICE.rooms) {
    const spots = roomSpots(room.id)
    const statuses = spots.map((s) => spotStatus(s.id))
    const anyAvailable = statuses.some((s) => s === 'free' || s === 'partial')
    const roomState = !anyAvailable
      ? 'is-busy'
      : statuses.every((s) => s === 'free')
        ? 'is-free'
        : 'is-partial'
    const { x, y, w, h } = room.rect
    const group = el('g', {
      class: `plan-room ${roomState}`,
      'data-testid': `plan-room-${room.id}`,
      role: 'link',
      tabindex: 0,
    }, svg)
    // Inset the visible card within its slot so adjacent rooms have clear gutters.
    const I = 8
    if (room.shape === 'oval') {
      el('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w / 2 - I, ry: h / 2 - I, class: 'plan-room-rect', filter: 'url(#cardShadow)' }, group)
    } else {
      el('rect', { x: x + I, y: y + I, width: w - 2 * I, height: h - 2 * I, rx: 18, class: 'plan-room-rect', filter: 'url(#cardShadow)' }, group)
    }
    const cardW = w - 2 * I
    const title = el('text', { x: x + w / 2, y: y + 30, class: 'plan-label' }, group)
    title.textContent = room.label
    fitText(title, cardW - 16)
    const sub = el('text', { x: x + w / 2, y: y + 47, class: 'plan-sublabel' }, group)
    sub.textContent = `${SHORT_KIND[room.kind]} · ${room.capacity}`
    fitText(sub, cardW - 16)

    const { desks, chairs, table } = roomFurniture(room, deskLayout)
    // Draw the shared table behind any seats so the seats sit on its edge.
    if (table) {
      if (table.shape === 'square') {
        el('rect', { x: table.cx - table.rx, y: table.cy - table.ry, width: 2 * table.rx, height: 2 * table.ry, rx: 6, class: 'plan-furniture' }, group)
      } else {
        el('ellipse', { cx: table.cx, cy: table.cy, rx: table.rx, ry: table.ry, class: 'plan-furniture' }, group)
      }
    }
    desks.forEach((desk, i) => {
      const spot = spots[i]
      const status = statuses[i]
      const node = desk.shape === 'chair'
        ? el('circle', {
            cx: desk.cx, cy: desk.cy, r: desk.r,
            class: `plan-desk plan-seat is-${status}`,
            'data-testid': `plan-desk-${spot.id}`,
            tabindex: 0,
            role: 'link',
          }, group)
        : el('rect', {
            x: desk.x, y: desk.y, width: desk.w, height: desk.h, rx: 5,
            class: `plan-desk is-${status}`,
            'data-testid': `plan-desk-${spot.id}`,
            tabindex: 0,
            role: 'link',
            ...(desk.rot ? { transform: `rotate(${desk.rot} ${desk.x + desk.w / 2} ${desk.y + desk.h / 2})` } : {}),
          }, group)
      const statusText = { free: 'free', full: 'fully booked', partial: 'partly booked', blocked: 'unavailable' }[status]
      node.appendChild(
        Object.assign(document.createElementNS(SVG_NS, 'title'), {
          textContent: `${spot.label} · ${statusText}`,
        }),
      )
      if (status !== 'blocked') {
        node.addEventListener('click', (e) => go(`demo.html?spot=${spot.id}`, e))
        node.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') go(`demo.html?spot=${spot.id}`, e)
        })
      }
    })
    for (const chair of chairs) {
      el('circle', { cx: chair.cx, cy: chair.cy, r: chair.r, class: 'plan-chair' }, group)
    }

    group.addEventListener('click', () => go(`demo.html?room=${room.id}`))
    group.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') go(`demo.html?room=${room.id}`)
    })
  }
}

function renderIndex() {
  index.replaceChildren()
  for (const room of OFFICE.rooms) {
    const spots = roomSpots(room.id)
    const freeCount = spots.filter((s) => spotStatus(s.id) === 'free' || spotStatus(s.id) === 'partial').length
    const li = document.createElement('li')
    const link = document.createElement('a')
    link.href = `demo.html?room=${room.id}&date=${selectedDate}`
    link.textContent = `${room.label} — ${KIND_LABELS[room.kind]}, ${room.capacity} ${room.capacity === 1 ? 'seat' : 'seats'}`
    const status = document.createElement('span')
    status.className = freeCount === 0 ? 'status-busy' : 'status-free'
    status.textContent =
      room.kind === 'meeting'
        ? freeCount === 0 ? 'booked' : 'free'
        : `${freeCount}/${spots.length} desks free`
    li.append(link, status)
    index.appendChild(li)
  }
}

function renderCalendar() {
  calCurrent.textContent = fmtDay(selectedDate) + (selectedDate === today ? ' · Today' : '')
  calWeek.replaceChildren()
  for (const day of weekDays(selectedDate)) {
    const d = parseISO(day)
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'cal-day'
    btn.dataset.date = day
    btn.dataset.testid = `cal-day-${day}`
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-selected', String(day === selectedDate))
    if (day === selectedDate) btn.classList.add('is-selected')
    if (day === today) btn.classList.add('is-today')
    btn.innerHTML = `<span class="cal-day-name">${WEEKDAY_FMT.format(d)}</span><span class="cal-day-num">${d.getDate()}</span>`
    btn.addEventListener('click', () => select(day))
    calWeek.appendChild(btn)
  }
}

function renderAll() {
  renderCalendar()
  renderPlan()
  renderIndex()
}

function select(date) {
  selectedDate = date
  renderAll()
}

document.querySelector('.calendar-bar').addEventListener('click', (e) => {
  const action = e.target.closest('[data-cal]')?.dataset.cal
  if (!action) return
  if (action === 'prev-day') select(addDays(selectedDate, -1))
  else if (action === 'next-day') select(addDays(selectedDate, 1))
  else if (action === 'prev-week') select(shiftWeek(selectedDate, -1))
  else if (action === 'next-week') select(shiftWeek(selectedDate, 1))
  else if (action === 'today') select(today)
})

renderAll()
