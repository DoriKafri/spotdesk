import {
  applyConfig, bookableSpotsFor, loadConfig, saveConfig, roomFurniture,
  newRoomId, defaultRoom, KIND_LABELS,
} from './office.js?v=g6'

const SVG_NS = 'http://www.w3.org/2000/svg'
const storage = window.localStorage

// Working config, persisted on every change so the rest of the site picks it up.
let cfg = loadConfig(storage)
cfg.rooms ??= {}
cfg.deskNames ??= {}
cfg.blocked ??= []
cfg.addedRooms ??= []
cfg.removedRooms ??= []
cfg.deskLayout ??= {}

const officeNameInput = document.getElementById('admin-office-name')
const savedLabel = document.getElementById('admin-saved')
const resetBtn = document.getElementById('admin-reset')
const addBtn = document.getElementById('admin-add-room')
const map = document.getElementById('admin-map')
const tabs = document.getElementById('admin-room-tabs')
const editorPane = document.getElementById('room-editors')

let selectedId = applyConfig(cfg).rooms[0]?.id ?? null
let selectedDeskId = null

const KIND_OPTIONS = ['office', 'team', 'focus', 'hotdesk', 'meeting', 'community']
const SHAPE_OPTIONS = [['rect', 'Rectangle'], ['oval', 'Oval']]
const TABLE_SHAPE_OPTIONS = [['round', 'Round'], ['oval', 'Oval'], ['square', 'Square']]
const isTableKind = (kind) => kind === 'meeting' || kind === 'community'

function flashSaved(text = 'All changes saved') {
  savedLabel.textContent = text
  savedLabel.classList.add('is-on')
  clearTimeout(flashSaved._t)
  flashSaved._t = setTimeout(() => savedLabel.classList.remove('is-on'), 1800)
}

function persist() {
  saveConfig(storage, cfg)
  flashSaved()
}

const effective = () => applyConfig(cfg)
const roomById = (id) => effective().rooms.find((r) => r.id === id)

function el(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  if (parent) parent.appendChild(node)
  return node
}

function setRoom(id, patch) {
  cfg.rooms[id] = { ...cfg.rooms[id], ...patch }
  persist()
}

function setRoomRect(id, rectPatch) {
  const base = roomById(id).rect
  cfg.rooms[id] = { ...cfg.rooms[id], rect: { ...base, ...rectPatch } }
  persist()
}

function setDeskLayout(spotId, patch) {
  cfg.deskLayout[spotId] = { ...cfg.deskLayout[spotId], ...patch }
  persist()
}

function clearDeskLayout(spotId) {
  delete cfg.deskLayout[spotId]
  persist()
}

function selectRoom(id) {
  selectedId = id
  selectedDeskId = null
  renderTabs()
  renderMap()
  renderEditor()
}

function selectDesk(spotId) {
  selectedDeskId = spotId
  renderMap()
  renderEditor()
  const row = document.querySelector(`[data-deskrow="${spotId}"]`)
  row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

function addRoom() {
  const id = newRoomId(effective().rooms)
  cfg.addedRooms = [...cfg.addedRooms, defaultRoom(id, 'office', effective().viewBox)]
  persist()
  selectRoom(id)
}

function deleteRoom(id) {
  if (!window.confirm(`Delete ${roomById(id).label}? This removes its desks and any bookings stop showing it.`)) return
  cfg.addedRooms = cfg.addedRooms.filter((r) => r.id !== id)
  if (!cfg.removedRooms.includes(id)) cfg.removedRooms.push(id)
  delete cfg.rooms[id]
  // Drop this room's desk names and blocks.
  for (const key of Object.keys(cfg.deskNames)) {
    if (key === id || key.startsWith(`${id}-`)) delete cfg.deskNames[key]
  }
  for (const key of Object.keys(cfg.deskLayout)) {
    if (key === id || key.startsWith(`${id}-`)) delete cfg.deskLayout[key]
  }
  cfg.blocked = cfg.blocked.filter((b) => b !== id && !b.startsWith(`${id}-`))
  saveConfig(storage, cfg)
  flashSaved('Room deleted')
  selectedId = effective().rooms[0]?.id ?? null
  renderTabs(); renderMap(); renderEditor()
}

// ---- Floor map: click to select, drag to reposition, shows furniture -------
function svgPoint(evt) {
  const pt = map.createSVGPoint()
  pt.x = evt.clientX
  pt.y = evt.clientY
  return pt.matrixTransform(map.getScreenCTM().inverse())
}

function availabilityClass(room) {
  const spots = bookableSpotsFor(effective(), cfg.deskNames).filter((s) => s.roomId === room.id)
  const blocked = spots.filter((s) => cfg.blocked.includes(s.id)).length
  if (blocked === 0) return ''
  return blocked === spots.length ? 'all-blocked' : 'some-blocked'
}

const deskTransform = (d) => (d.rot ? `rotate(${d.rot} ${d.x + d.w / 2} ${d.y + d.h / 2})` : null)

// Draw a room's desks / table / chairs. For the selected room the desks become
// draggable and selectable so they can be positioned and rotated.
function drawFurniture(group, room, interactive) {
  const { desks, chairs, table } = roomFurniture(room, cfg.deskLayout)
  if (table) {
    if (table.shape === 'square') {
      el('rect', {
        x: table.cx - table.rx, y: table.cy - table.ry,
        width: 2 * table.rx, height: 2 * table.ry, rx: 6, class: 'admin-furniture',
      }, group)
    } else {
      el('ellipse', { cx: table.cx, cy: table.cy, rx: table.rx, ry: table.ry, class: 'admin-furniture' }, group)
    }
  }
  for (const c of chairs) el('circle', { cx: c.cx, cy: c.cy, r: c.r, class: 'admin-chair' }, group)
  for (const d of desks) {
    const sel = interactive && d.id === selectedDeskId
    const cls = `${d.shape === 'chair' ? 'admin-chair' : 'admin-desk'}${interactive ? ' is-interactive' : ''}${sel ? ' is-selected-desk' : ''}`
    const attrs = d.shape === 'chair'
      ? { cx: d.cx, cy: d.cy, r: d.r, class: cls }
      : { x: d.x, y: d.y, width: d.w, height: d.h, rx: 4, class: cls }
    const t = deskTransform(d)
    if (t && d.shape !== 'chair') attrs.transform = t
    if (interactive) attrs['data-testid'] = `admin-desk-${d.id}`
    const node = el(d.shape === 'chair' ? 'circle' : 'rect', attrs, group)
    if (interactive) enableDeskDrag(node, room, d)
  }
}

function enableDeskDrag(node, room, desk) {
  let start = null
  let moved = false
  const place = (nx, ny) => {
    if (desk.shape === 'chair') {
      node.setAttribute('cx', nx + desk.r)
      node.setAttribute('cy', ny + desk.r)
    } else {
      node.setAttribute('x', nx)
      node.setAttribute('y', ny)
      if (desk.rot) node.setAttribute('transform', `rotate(${desk.rot} ${nx + desk.w / 2} ${ny + desk.h / 2})`)
    }
  }
  node.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    const p = svgPoint(e)
    start = { px: p.x, py: p.y, x: desk.x, y: desk.y }
    moved = false
    node.setPointerCapture(e.pointerId)
    node.classList.add('is-dragging')
  })
  node.addEventListener('pointermove', (e) => {
    if (!start) return
    e.stopPropagation()
    const p = svgPoint(e)
    if (Math.abs(p.x - start.px) > 2 || Math.abs(p.y - start.py) > 2) moved = true
    const { x: rx, y: ry, w: rw, h: rh } = room.rect
    const nx = Math.round(Math.max(rx + 2, Math.min(rx + rw - desk.w - 2, start.x + (p.x - start.px))))
    const ny = Math.round(Math.max(ry + 2, Math.min(ry + rh - desk.h - 2, start.y + (p.y - start.py))))
    node._pending = { x: nx, y: ny }
    place(nx, ny)
  })
  const end = (e) => {
    if (!start) return
    e.stopPropagation()
    const wasDrag = moved
    if (wasDrag && node._pending) setDeskLayout(desk.id, node._pending)
    node._pending = null
    start = null
    node.classList.remove('is-dragging')
    if (wasDrag) { renderMap(); renderEditor() }
    else selectDesk(desk.id)
  }
  node.addEventListener('pointerup', end)
  node.addEventListener('pointercancel', end)
}

function renderMap() {
  const office = effective()
  map.setAttribute('viewBox', `0 0 ${office.viewBox.w} ${office.viewBox.h}`)
  map.replaceChildren()
  el('rect', { x: 20, y: 10, width: office.viewBox.w - 40, height: office.viewBox.h - 20, rx: 20, class: 'admin-floor' }, map)
  for (const room of office.rooms) {
    const { x, y, w, h } = room.rect
    const selected = room.id === selectedId
    const g = el('g', {
      class: `admin-room ${selected ? 'is-selected' : ''} ${availabilityClass(room)}`,
      'data-room-id': room.id,
      'data-testid': `admin-map-${room.id}`,
      tabindex: 0,
      role: 'button',
      'aria-label': `${room.label} — click to edit`,
    }, map)
    if (room.shape === 'oval') {
      el('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, class: 'admin-room-rect' }, g)
    } else {
      el('rect', { x, y, width: w, height: h, rx: 12, class: 'admin-room-rect' }, g)
    }
    drawFurniture(g, room, selected)
    el('text', { x: x + w / 2, y: y + 26, class: 'admin-room-label' }, g).textContent = room.label
    enableDrag(g, room.id)
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectRoom(room.id) }
    })
  }
}

function enableDrag(g, id) {
  let start = null
  let moved = false
  g.addEventListener('pointerdown', (e) => {
    const rect = roomById(id).rect
    const p = svgPoint(e)
    start = { px: p.x, py: p.y, x: rect.x, y: rect.y, w: rect.w, h: rect.h, vb: effective().viewBox }
    moved = false
    g.setPointerCapture(e.pointerId)
    g.classList.add('is-dragging')
  })
  g.addEventListener('pointermove', (e) => {
    if (!start) return
    const p = svgPoint(e)
    if (Math.abs(p.x - start.px) > 2 || Math.abs(p.y - start.py) > 2) moved = true
    const nx = Math.round(Math.max(20, Math.min(start.vb.w - 20 - start.w, start.x + (p.x - start.px))))
    const ny = Math.round(Math.max(10, Math.min(start.vb.h - 10 - start.h, start.y + (p.y - start.py))))
    const dx = nx - start.x
    const dy = ny - start.y
    g.setAttribute('transform', `translate(${dx} ${dy})`)
    g._pending = { x: nx, y: ny }
  })
  const end = () => {
    if (start && g._pending) {
      setRoomRect(id, g._pending)
      g._pending = null
    }
    const wasDrag = moved
    start = null
    g.classList.remove('is-dragging')
    g.removeAttribute('transform')
    // A click (no drag) selects; a drag re-renders so the panel and map agree.
    if (id !== selectedId) selectRoom(id)
    else if (wasDrag) { renderMap(); renderEditor() }
  }
  g.addEventListener('pointerup', end)
  g.addEventListener('pointercancel', end)
}

// ---- Room tabs ----------------------------------------------------------
function renderTabs() {
  tabs.replaceChildren()
  for (const room of effective().rooms) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `admin-tab ${room.id === selectedId ? 'is-active' : ''}`
    btn.dataset.testid = `room-tab-${room.id}`
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-selected', String(room.id === selectedId))
    btn.textContent = room.label
    btn.addEventListener('click', () => selectRoom(room.id))
    tabs.appendChild(btn)
  }
}

// ---- Single-room editor panel ------------------------------------------
function labeledField(labelText, input) {
  const wrap = document.createElement('label')
  wrap.className = 'admin-field'
  wrap.append(Object.assign(document.createElement('span'), { textContent: labelText }), input)
  return wrap
}

function numberInput(value, testid, onChange) {
  const i = document.createElement('input')
  i.type = 'number'
  i.value = value
  i.dataset.testid = testid
  i.addEventListener('change', () => onChange(Number(i.value)))
  return i
}

function selectField(labelText, options, current, testid, onChange) {
  const sel = document.createElement('select')
  sel.dataset.testid = testid
  for (const [value, text] of options) {
    const opt = document.createElement('option')
    opt.value = value
    opt.textContent = text
    if (value === current) opt.selected = true
    sel.appendChild(opt)
  }
  sel.addEventListener('change', () => onChange(sel.value))
  return labeledField(labelText, sel)
}

function renderEditor() {
  if (!selectedId) { editorPane.replaceChildren(); return }
  const room = roomById(selectedId)
  if (!room) { editorPane.replaceChildren(); return }
  const tableKind = isTableKind(room.kind)
  const spots = bookableSpotsFor(effective(), cfg.deskNames).filter((s) => s.roomId === room.id)
  editorPane.replaceChildren()

  const card = document.createElement('div')
  card.className = 'room-editor'

  // Header: name + kind badge + delete
  const head = document.createElement('div')
  head.className = 'room-editor-head'
  const nameInput = document.createElement('input')
  nameInput.type = 'text'
  nameInput.value = room.label
  nameInput.className = 'room-name-input'
  nameInput.dataset.testid = `room-name-${room.id}`
  nameInput.addEventListener('change', () => {
    setRoom(room.id, { label: nameInput.value.trim() || room.label })
    renderTabs(); renderMap(); renderEditor()
  })
  head.append(labeledField('Room name', nameInput))
  const badge = document.createElement('span')
  badge.className = `kind-badge kind-${room.kind}`
  badge.textContent = KIND_LABELS[room.kind]
  head.appendChild(badge)
  card.appendChild(head)

  // Type / shape selectors
  const props = document.createElement('div')
  props.className = 'room-prop-grid'
  props.append(
    selectField('Type', KIND_OPTIONS.map((k) => [k, KIND_LABELS[k]]), room.kind, `room-kind-${room.id}`, (v) => {
      setRoom(room.id, { kind: v })
      renderTabs(); renderMap(); renderEditor()
    }),
    selectField('Room shape', SHAPE_OPTIONS, room.shape, `room-shape-${room.id}`, (v) => {
      setRoom(room.id, { shape: v }); renderMap()
    }),
  )
  if (tableKind) {
    props.append(
      selectField('Table shape', TABLE_SHAPE_OPTIONS, room.tableShape, `table-shape-${room.id}`, (v) => {
        setRoom(room.id, { tableShape: v }); renderMap()
      }),
    )
  }
  card.appendChild(props)

  // Capacity stepper — "Desks" for desk rooms, "Seats" for tables.
  const seatWord = tableKind ? 'Seats' : 'Desks'
  const capWrap = document.createElement('div')
  capWrap.className = 'cap-stepper'
  capWrap.append(Object.assign(document.createElement('span'), { className: 'cap-label', textContent: seatWord }))
  const dec = Object.assign(document.createElement('button'), { type: 'button', className: 'step-btn', textContent: '−', ariaLabel: `Remove a ${seatWord.toLowerCase()}` })
  const inc = Object.assign(document.createElement('button'), { type: 'button', className: 'step-btn', textContent: '+', ariaLabel: `Add a ${seatWord.toLowerCase()}` })
  const capInput = numberInput(room.capacity, `room-cap-${room.id}`, (v) => {
    setRoom(room.id, { capacity: Math.max(1, Math.min(20, v || 1)) })
    renderEditor(); renderMap()
  })
  capInput.className = 'cap-value'
  capInput.min = 1; capInput.max = 20
  const changeCap = (delta) => {
    const next = Math.max(1, Math.min(20, (Number(capInput.value) || 1) + delta))
    setRoom(room.id, { capacity: next })
    renderEditor(); renderMap()
  }
  dec.addEventListener('click', () => changeCap(-1))
  inc.addEventListener('click', () => changeCap(1))
  capWrap.append(dec, capInput, inc)
  card.appendChild(capWrap)

  // Per-seat name + availability (everything except whole-room meeting tables)
  if (room.kind !== 'meeting') {
    const deskWrap = document.createElement('div')
    deskWrap.className = 'desk-editors'
    deskWrap.append(Object.assign(document.createElement('p'), { className: 'desk-heading', textContent: tableKind ? 'Seats' : 'Desks' }))
    deskWrap.append(Object.assign(document.createElement('p'), {
      className: 'desk-subhint',
      textContent: tableKind ? 'Drag seats on the map to place them.' : 'Drag desks on the map to place them, then rotate below.',
    }))
    for (const spot of spots) {
      const row = document.createElement('div')
      const isBlocked = cfg.blocked.includes(spot.id)
      const isSelDesk = spot.id === selectedDeskId
      row.className = `desk-row ${isBlocked ? 'is-blocked' : ''} ${isSelDesk ? 'is-selected' : ''}`
      row.dataset.deskrow = spot.id
      row.addEventListener('click', (e) => {
        if (e.target.closest('input, button, label')) return
        selectDesk(spot.id)
      })

      const main = document.createElement('div')
      main.className = 'desk-row-main'

      const dn = document.createElement('input')
      dn.type = 'text'
      dn.value = cfg.deskNames[spot.id] ?? spot.label
      dn.dataset.testid = `desk-name-${spot.id}`
      dn.addEventListener('change', () => {
        if (dn.value.trim()) cfg.deskNames[spot.id] = dn.value.trim()
        else delete cfg.deskNames[spot.id]
        persist()
      })

      const sw = document.createElement('label')
      sw.className = 'switch'
      sw.title = 'Toggle availability'
      const cb = document.createElement('input')
      cb.type = 'checkbox'
      cb.checked = isBlocked
      cb.dataset.testid = `desk-block-${spot.id}`
      const track = document.createElement('span')
      track.className = 'switch-track'
      const state = document.createElement('span')
      state.className = 'switch-state'
      state.textContent = isBlocked ? 'Blocked' : 'Available'
      cb.addEventListener('change', () => {
        if (cb.checked) cfg.blocked = [...new Set([...cfg.blocked, spot.id])]
        else cfg.blocked = cfg.blocked.filter((b) => b !== spot.id)
        row.classList.toggle('is-blocked', cb.checked)
        state.textContent = cb.checked ? 'Blocked' : 'Available'
        persist(); renderMap()
      })
      sw.append(cb, track, state)

      main.append(dn, sw)
      row.appendChild(main)

      // Layout tools: rotate (real desks only) + reset to auto position.
      const tools = document.createElement('div')
      tools.className = 'desk-row-tools'
      const hasOverride = Boolean(cfg.deskLayout[spot.id])

      if (!tableKind) {
        const rot = ((cfg.deskLayout[spot.id]?.rot ?? 0) % 360 + 360) % 360
        const rotWrap = document.createElement('div')
        rotWrap.className = 'desk-rotate'
        rotWrap.append(Object.assign(document.createElement('span'), { className: 'desk-rotate-label', textContent: 'Rotate' }))
        const rotBy = (delta) => {
          const cur = ((cfg.deskLayout[spot.id]?.rot ?? 0) % 360 + 360) % 360
          setDeskLayout(spot.id, { rot: ((cur + delta) % 360 + 360) % 360 })
          renderMap(); renderEditor()
        }
        const ccw = Object.assign(document.createElement('button'), { type: 'button', className: 'rot-btn', textContent: '⟲', ariaLabel: 'Rotate left' })
        const cw = Object.assign(document.createElement('button'), { type: 'button', className: 'rot-btn', textContent: '⟳', ariaLabel: 'Rotate right' })
        const rotInput = document.createElement('input')
        rotInput.type = 'number'
        rotInput.className = 'rot-value'
        rotInput.min = 0; rotInput.max = 359; rotInput.step = 15
        rotInput.value = rot
        rotInput.dataset.testid = `desk-rot-${spot.id}`
        rotInput.addEventListener('change', () => {
          setDeskLayout(spot.id, { rot: ((Number(rotInput.value) || 0) % 360 + 360) % 360 })
          renderMap(); renderEditor()
        })
        ccw.addEventListener('click', () => rotBy(-15))
        cw.addEventListener('click', () => rotBy(15))
        rotWrap.append(ccw, rotInput, Object.assign(document.createElement('span'), { className: 'rot-deg', textContent: '°' }), cw)
        tools.appendChild(rotWrap)
      }

      const reset = Object.assign(document.createElement('button'), {
        type: 'button', className: 'btn btn-ghost btn-sm desk-reset', textContent: 'Reset position',
      })
      reset.dataset.testid = `desk-reset-${spot.id}`
      reset.disabled = !hasOverride
      reset.addEventListener('click', () => { clearDeskLayout(spot.id); renderMap(); renderEditor() })
      tools.appendChild(reset)

      row.appendChild(tools)
      deskWrap.appendChild(row)
    }
    card.appendChild(deskWrap)
  } else {
    card.appendChild(Object.assign(document.createElement('p'), {
      className: 'editor-note', textContent: 'The meeting room is booked as a whole — set the number of seats around the table above.',
    }))
  }

  // Advanced: position & size (collapsed)
  const details = document.createElement('details')
  details.className = 'adv-position'
  const summary = document.createElement('summary')
  summary.textContent = 'Position & size'
  details.appendChild(summary)
  const grid = document.createElement('div')
  grid.className = 'room-editor-grid'
  grid.append(labeledField('X', numberInput(room.rect.x, `room-x-${room.id}`, (v) => { setRoomRect(room.id, { x: v }); renderMap() })))
  grid.append(labeledField('Y', numberInput(room.rect.y, `room-y-${room.id}`, (v) => { setRoomRect(room.id, { y: v }); renderMap() })))
  grid.append(labeledField('Width', numberInput(room.rect.w, `room-w-${room.id}`, (v) => { setRoomRect(room.id, { w: v }); renderMap() })))
  grid.append(labeledField('Height', numberInput(room.rect.h, `room-h-${room.id}`, (v) => { setRoomRect(room.id, { h: v }); renderMap() })))
  details.appendChild(grid)
  card.appendChild(details)

  // Delete this room
  const del = document.createElement('button')
  del.type = 'button'
  del.className = 'btn btn-ghost btn-sm room-delete'
  del.dataset.testid = `room-delete-${room.id}`
  del.textContent = 'Delete room'
  del.addEventListener('click', () => deleteRoom(room.id))
  card.appendChild(del)

  editorPane.appendChild(card)
}

// ---- Top-level controls -------------------------------------------------
officeNameInput.value = effective().name
officeNameInput.addEventListener('change', () => {
  cfg.officeName = officeNameInput.value.trim() || undefined
  persist()
})

addBtn.addEventListener('click', addRoom)

resetBtn.addEventListener('click', () => {
  if (!window.confirm('Reset the whole floor to its default layout, names and availability?')) return
  cfg = { rooms: {}, deskNames: {}, blocked: [], addedRooms: [], removedRooms: [], deskLayout: {} }
  saveConfig(storage, cfg)
  officeNameInput.value = effective().name
  selectedId = effective().rooms[0]?.id ?? null
  selectedDeskId = null
  renderTabs(); renderMap(); renderEditor()
  flashSaved('Reset to default')
})

renderTabs()
renderMap()
renderEditor()
