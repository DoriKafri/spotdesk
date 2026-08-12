// Develeap TLV office layout — rooms 205–214 as laid out on the floorplan.
// Rect coordinates are in the floorplan's SVG space (viewBox 0 0 1000 560).

export const OFFICE = {
  name: 'Develeap TLV',
  viewBox: { w: 1000, h: 560 },
  rooms: [
    // Top row of private offices, left to right.
    { id: '205', label: 'Room 205', kind: 'office', capacity: 3, rect: { x: 75, y: 20, w: 135, h: 145 } },
    { id: '206', label: 'Room 206', kind: 'office', capacity: 4, rect: { x: 215, y: 20, w: 135, h: 145 } },
    { id: '207', label: 'Room 207', kind: 'office', capacity: 4, rect: { x: 355, y: 20, w: 135, h: 145 } },
    { id: '208', label: 'Room 208', kind: 'office', capacity: 4, rect: { x: 495, y: 20, w: 135, h: 145 } },
    { id: '209', label: 'Room 209', kind: 'office', capacity: 2, rect: { x: 635, y: 20, w: 105, h: 145 } },
    // Large team room spanning the right edge.
    { id: '210', label: 'Room 210', kind: 'team', capacity: 8, rect: { x: 760, y: 20, w: 220, h: 285 } },
    // Small focus rooms in the middle of the open space.
    { id: '214', label: 'Room 214', kind: 'focus', capacity: 2, rect: { x: 400, y: 230, w: 115, h: 100 } },
    { id: '213', label: 'Room 213', kind: 'focus', capacity: 1, rect: { x: 520, y: 230, w: 100, h: 100 } },
    // Round-table meeting room, bottom center.
    { id: '212', label: 'Room 212', kind: 'meeting', capacity: 6, rect: { x: 470, y: 345, w: 185, h: 185 } },
    // Open hot-desk area, bottom right.
    { id: '211', label: 'Room 211', kind: 'hotdesk', capacity: 8, rect: { x: 740, y: 320, w: 240, h: 210 } },
  ],
  // Non-bookable common areas, drawn for orientation only.
  commons: [
    { label: 'Reception', rect: { x: 40, y: 345, w: 300, h: 185 } },
    { label: 'Stairs & lifts', rect: { x: 40, y: 175, w: 25, h: 160 } },
  ],
}

export const KIND_LABELS = {
  office: 'Private office',
  team: 'Team room',
  meeting: 'Meeting room',
  focus: 'Focus booth',
  hotdesk: 'Hot desks',
  community: 'Community table',
}

// Kinds that arrange chairs around a shared table rather than a desk grid.
const TABLE_KINDS = new Set(['meeting', 'community'])

export function roomById(id) {
  return OFFICE.rooms.find((r) => r.id === id) ?? null
}

export function pickRoomFromQuery(queryString) {
  const requested = new URLSearchParams(queryString).get('room')
  return roomById(requested)?.id ?? OFFICE.rooms[0].id
}

// Bookable spots: every desk is booked individually; the meeting room is
// booked as a whole (you reserve the table, not a chair).
let spotsCache = null

// Spots for an arbitrary (possibly admin-edited) office, with optional custom
// desk/room display names keyed by spot id.
export function bookableSpotsFor(office, deskNames = {}) {
  return office.rooms.flatMap((room) => {
    if (room.kind === 'meeting') {
      return [{
        id: room.id,
        roomId: room.id,
        label: deskNames[room.id] ?? `${room.label} — whole room (${room.capacity} seats)`,
        kind: room.kind,
      }]
    }
    const seatWord = room.kind === 'community' ? 'Seat' : 'Desk'
    return Array.from({ length: room.capacity }, (_, i) => {
      const id = `${room.id}-${i + 1}`
      return {
        id,
        roomId: room.id,
        label: deskNames[id] ?? `${room.label} · ${seatWord} ${i + 1}`,
        kind: room.kind,
      }
    })
  })
}

export function bookableSpots() {
  if (!spotsCache) spotsCache = bookableSpotsFor(OFFICE)
  return spotsCache
}

// --- Admin config: overrides layered on top of the base OFFICE -------------
export const CONFIG_KEY = 'spotdesk-office-config'

export function loadConfig(storage) {
  try {
    return JSON.parse(storage.getItem(CONFIG_KEY)) ?? {}
  } catch {
    return {}
  }
}

export function saveConfig(storage, config) {
  storage.setItem(CONFIG_KEY, JSON.stringify(config))
}

export function applyConfig(config = {}) {
  const removed = new Set(config.removedRooms ?? [])
  const base = [...OFFICE.rooms, ...(config.addedRooms ?? [])].filter((r) => !removed.has(r.id))
  const rooms = base.map((room) => {
    const o = config.rooms?.[room.id] ?? {}
    return {
      ...room,
      label: o.label ?? room.label,
      kind: o.kind ?? room.kind,
      capacity: o.capacity ?? room.capacity,
      shape: o.shape ?? room.shape ?? 'rect',
      tableShape: o.tableShape ?? room.tableShape ?? 'round',
      rect: { ...room.rect, ...(o.rect ?? {}) },
    }
  })
  return { ...OFFICE, name: config.officeName ?? OFFICE.name, rooms }
}

// Next free custom room id ('c1', 'c2', …) that won't clash with any existing.
export function newRoomId(rooms) {
  let n = 1
  const taken = new Set(rooms.map((r) => r.id))
  while (taken.has(`c${n}`)) n++
  return `c${n}`
}

// A reasonable starting room: centred in the office, sized for its kind.
export function defaultRoom(id, kind = 'office', viewBox = OFFICE.viewBox) {
  const isTable = TABLE_KINDS.has(kind)
  const w = isTable ? 200 : 180
  const h = isTable ? 200 : 150
  return {
    id,
    label: `New ${KIND_LABELS[kind] ?? 'room'}`,
    kind,
    capacity: isTable ? 6 : 4,
    shape: 'rect',
    tableShape: 'round',
    rect: {
      x: Math.round((viewBox.w - w) / 2),
      y: Math.round((viewBox.h - h) / 2),
      w,
      h,
    },
  }
}

export function blockedSet(config = {}) {
  return new Set(config.blocked ?? [])
}

export function spotById(id) {
  return bookableSpots().find((s) => s.id === id) ?? null
}

export function pickSpotFromQuery(queryString) {
  const params = new URLSearchParams(queryString)
  const spot = spotById(params.get('spot'))
  if (spot) return spot.id
  const room = roomById(params.get('room'))
  if (room) return bookableSpots().find((s) => s.roomId === room.id).id
  return bookableSpots()[0].id
}

// Furniture layout, in the same SVG coordinate space as the room rects.
// The top of each room is reserved for its label; desks fill the space below
// in a centred grid. The meeting room gets a round table with a chair ring.
const DESK = { w: 36, h: 22 }
const CHAIR_R = 7
const GAP = 10
const PAD = 16
const LABEL_BAND = 52

// Lay out a shared table (round / oval / square) with a ring of chairs.
// Returns the table geometry and the chair centres around it.
function tableLayout(room) {
  const { x, y, w, h } = room.rect
  const cx = x + w / 2
  const cy = y + LABEL_BAND + (h - LABEL_BAND - PAD) / 2
  const shape = room.tableShape ?? 'round'
  // Reserve room for the chair ring so chairs stay inside the walls.
  const slack = 2 * CHAIR_R + 8
  const availHX = Math.max(14, (w - 2 * PAD) / 2 - slack)
  const availHY = Math.max(10, (h - LABEL_BAND - PAD) / 2 - slack)

  let rx, ry
  if (shape === 'round') {
    rx = ry = Math.max(12, Math.min(availHX, availHY))
  } else {
    rx = availHX
    ry = availHY
  }
  const table = { shape, cx, cy, rx, ry }
  if (shape === 'round') table.r = rx // legacy field for round tables

  const n = room.capacity
  const ax = rx + CHAIR_R + 5
  const ay = ry + CHAIR_R + 5
  const chairs = []
  if (shape === 'square') {
    // Distribute chairs around the table's rectangular perimeter.
    const per = 2 * (2 * ax + 2 * ay)
    for (let i = 0; i < n; i++) {
      let d = (i / n) * per
      let px, py
      if (d < 2 * ax) { px = cx - ax + d; py = cy - ay }
      else if (d < 2 * ax + 2 * ay) { px = cx + ax; py = cy - ay + (d - 2 * ax) }
      else if (d < 4 * ax + 2 * ay) { px = cx + ax - (d - 2 * ax - 2 * ay); py = cy + ay }
      else { px = cx - ax; py = cy + ay - (d - 4 * ax - 2 * ay) }
      chairs.push({ cx: px, cy: py, r: CHAIR_R })
    }
  } else {
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * 2 * Math.PI - Math.PI / 2
      chairs.push({ cx: cx + Math.cos(angle) * ax, cy: cy + Math.sin(angle) * ay, r: CHAIR_R })
    }
  }
  return { table, chairs }
}

// Layer a per-desk manual override (drag position / rotation) onto a desk that
// the auto-layout produced. Overrides are keyed by spot id in the admin config.
function withDeskOverride(desk, id, deskLayout) {
  desk.id = id
  desk.rot = 0
  const o = deskLayout[id]
  if (!o) return desk
  if (Number.isFinite(o.x)) desk.x = o.x
  if (Number.isFinite(o.y)) desk.y = o.y
  if (desk.shape === 'chair') {
    desk.cx = desk.x + desk.r
    desk.cy = desk.y + desk.r
  }
  if (Number.isFinite(o.rot)) desk.rot = o.rot
  return desk
}

// `deskLayout` maps a spot id to a manual { x, y, rot } override; absent
// entries fall back to the centred auto-layout below.
export function roomFurniture(room, deskLayout = {}) {
  const { x, y, w, h } = room.rect
  if (TABLE_KINDS.has(room.kind)) {
    const { table, chairs } = tableLayout(room)
    // The meeting room books as a whole (chairs are decorative). A community
    // table books per seat, so each chair becomes a bookable seat-desk.
    if (room.kind === 'community') {
      const desks = chairs.map((c, i) =>
        withDeskOverride(
          { x: c.cx - c.r, y: c.cy - c.r, w: 2 * c.r, h: 2 * c.r, cx: c.cx, cy: c.cy, r: c.r, shape: 'chair' },
          `${room.id}-${i + 1}`,
          deskLayout,
        ),
      )
      return { desks, chairs: [], table }
    }
    return { desks: [], chairs, table }
  }

  const usableW = w - 2 * PAD
  const usableH = h - LABEL_BAND - PAD
  const maxCols = Math.max(1, Math.floor((usableW + GAP) / (DESK.w + GAP)))
  const cols = Math.min(room.capacity, maxCols)
  const rows = Math.ceil(room.capacity / cols)
  const gridH = rows * DESK.h + (rows - 1) * GAP
  const top = y + LABEL_BAND + Math.max(0, (usableH - gridH) / 2)

  const desks = []
  for (let i = 0; i < room.capacity; i++) {
    const row = Math.floor(i / cols)
    const inRow = row === rows - 1 ? room.capacity - row * cols : cols
    const rowW = inRow * DESK.w + (inRow - 1) * GAP
    const left = x + PAD + (usableW - rowW) / 2
    desks.push(withDeskOverride(
      {
        x: left + (i % cols) * (DESK.w + GAP),
        y: top + row * (DESK.h + GAP),
        w: DESK.w,
        h: DESK.h,
      },
      `${room.id}-${i + 1}`,
      deskLayout,
    ))
  }
  return { desks, chairs: [], table: null }
}

export function isRoomBusyAt(bookings, roomId, date, time) {
  // Bookings are half-open intervals: busy at start, free again at end.
  // "HH:MM" strings compare correctly lexicographically.
  return bookings.some(
    (b) => b.roomId === roomId && b.date === date && b.start <= time && time < b.end,
  )
}
