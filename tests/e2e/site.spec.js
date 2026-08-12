import { test, expect } from '@playwright/test'

test.describe('homepage', () => {
  test('renders hero, sections and CTAs', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/SpotDesk/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('every spot')
    await expect(page.getByTestId('hero-trial')).toBeVisible()
    await expect(page.getByTestId('hero-demo')).toBeVisible()
    for (const id of ['features', 'testimonials', 'demo-offer']) {
      await expect(page.locator(`#${id}`)).toBeAttached()
    }
    await expect(page.locator('.feature')).toHaveCount(6)
  })

  test('nav links navigate to floorplan and the Book now CTA', async ({ page }) => {
    await page.goto('/')
    await page.locator('.nav-links').getByRole('link', { name: 'Floorplan' }).click()
    await expect(page).toHaveURL(/floorplan\.html/)
    await page.goto('/')
    await page.getByTestId('cta-trial').click()
    await expect(page).toHaveURL(/booknow\.html/)
    await expect(page.getByTestId('book-now-btn')).toBeVisible()
  })

  test('has no pricing or payment content', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#pricing')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('$')
  })

  test('@mobile nav collapses to hamburger and opens', async ({ page }) => {
    await page.goto('/')
    const toggle = page.locator('.nav-toggle')
    await expect(toggle).toBeVisible()
    await expect(page.locator('.nav-links')).toBeHidden()
    await toggle.click()
    await expect(page.locator('.nav-links')).toBeVisible()
    await expect(page.getByTestId('hero-trial')).toBeVisible()
  })
})

test.describe('login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login.html')
  })

  test('rejects an invalid email', async ({ page }) => {
    await page.getByTestId('login-email').fill('not-an-email')
    await page.getByTestId('login-password').fill('secret1')
    await page.getByTestId('login-submit').click()
    await expect(page.getByTestId('login-message')).toContainText(/email/i)
    await expect(page).toHaveURL(/login\.html/)
  })

  test('rejects a short password', async ({ page }) => {
    await page.getByTestId('login-email').fill('dana@example.com')
    await page.getByTestId('login-password').fill('123')
    await page.getByTestId('login-submit').click()
    await expect(page.getByTestId('login-message')).toContainText(/password/i)
  })

  test('logs in, shows greeting in nav, and pre-fills the demo name', async ({ page }) => {
    await page.getByTestId('login-email').fill('dana.levi@example.com')
    await page.getByTestId('login-password').fill('secret1')
    await page.getByTestId('login-submit').click()
    await expect(page).toHaveURL(/demo\.html/)
    await expect(page.getByTestId('nav-greeting')).toContainText('Hi, Dana Levi')
    await expect(page.getByTestId('input-name')).toHaveValue('Dana Levi')
  })

  test('logout returns the nav to logged-out state', async ({ page }) => {
    await page.getByTestId('login-email').fill('dana@example.com')
    await page.getByTestId('login-password').fill('secret1')
    await page.getByTestId('login-submit').click()
    await expect(page).toHaveURL(/demo\.html/)
    await page.getByTestId('nav-logout').click()
    await expect(page.getByTestId('nav-login')).toBeVisible()
    await expect(page.getByTestId('nav-greeting')).toHaveCount(0)
  })

  test('homepage nav shows a login link when logged out', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('nav-login')).toHaveText('Log in')
  })
})

test.describe('Develeap TLV floorplan', () => {
  const ROOM_IDS = ['205', '206', '207', '208', '209', '210', '211', '212', '213', '214']

  test.beforeEach(async ({ page }) => {
    await page.goto('/floorplan.html')
  })

  test('renders the office with all ten rooms and a legend', async ({ page }) => {
    await expect(page.getByTestId('office-name')).toHaveText('Develeap TLV office')
    for (const id of ROOM_IDS) {
      await expect(page.getByTestId(`plan-room-${id}`)).toBeVisible()
    }
    await expect(page.getByTestId('plan-legend')).toBeVisible()
    await expect(page.getByTestId('room-index').locator('li')).toHaveCount(ROOM_IDS.length)
  })

  test('rooms show their desks; the meeting room has a table with chairs', async ({ page }) => {
    await expect(page.getByTestId('plan-room-210').locator('.plan-desk')).toHaveCount(8)
    await expect(page.getByTestId('plan-room-213').locator('.plan-desk')).toHaveCount(1)
    const meeting = page.getByTestId('plan-room-212')
    await expect(meeting.locator('.plan-desk')).toHaveCount(0)
    await expect(meeting.locator('.plan-furniture')).toHaveCount(1)
    await expect(meeting.locator('.plan-chair')).toHaveCount(6)
  })

  test('clicking a room opens the demo with that room preselected', async ({ page }) => {
    await page.getByTestId('plan-room-212').click()
    await expect(page).toHaveURL(/demo\.html\?room=212/)
    await expect(page.getByTestId('select-room')).toHaveValue('212')
  })

  test('rooms start free and a booking flow from the map completes', async ({ page }) => {
    await expect(page.getByTestId('plan-room-210').locator('.plan-room-rect')).toBeVisible()
    await page.getByTestId('plan-room-210').click()
    await page.getByTestId('clear-demo').click()
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Room 210 · Desk 1 is yours')
  })

  test('clicking a single desk opens the demo with that desk preselected', async ({ page }) => {
    await page.getByTestId('plan-desk-206-3').click()
    await expect(page).toHaveURL(/demo\.html\?spot=206-3/)
    await expect(page.getByTestId('select-room')).toHaveValue('206-3')
  })

  test('booking a desk marks only that desk busy for the booked time', async ({ page }) => {
    // Book desk 205-2 for the whole day via the demo, then check the map.
    await page.getByTestId('plan-desk-205-2').click()
    await page.getByTestId('clear-demo').click()
    await page.getByTestId('input-name').fill('Dana')
    while (await page.locator('.slot:enabled').count()) {
      await page.locator('.slot:enabled').first().click()
      await page.getByTestId('book-btn').click()
      await expect(page.getByTestId('form-message')).toContainText('Booked!')
    }
    await page.goto('/floorplan.html')
    const indexEntry = page.getByTestId('room-index').locator('li', { hasText: 'Room 205' })
    await expect(indexEntry).toContainText(/[23]\/3 desks free/)
  })

  test('homepage links to the floorplan', async ({ page }) => {
    await page.goto('/')
    await page.locator('.nav-links').getByRole('link', { name: 'Floorplan' }).click()
    await expect(page).toHaveURL(/floorplan\.html/)
    await expect(page.getByTestId('office-name')).toBeVisible()
  })
})

test.describe('floorplan calendar', () => {
  const iso = (d) =>
    [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  const todayISO = iso(new Date())
  const plusDaysISO = (n) => {
    const d = new Date()
    d.setDate(d.getDate() + n)
    return iso(d)
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/floorplan.html')
  })

  test('shows a week strip of 7 days with today selected', async ({ page }) => {
    await expect(page.getByTestId('cal-week').locator('.cal-day')).toHaveCount(7)
    await expect(page.getByTestId('cal-current')).toContainText('Today')
    await expect(page.getByTestId(`cal-day-${todayISO}`)).toHaveClass(/is-selected/)
  })

  test('day and week navigation move the selected date', async ({ page }) => {
    await page.getByTestId('cal-next-day').click()
    await expect(page.getByTestId(`cal-day-${plusDaysISO(1)}`)).toHaveClass(/is-selected/)

    await page.getByTestId('cal-today').click()
    await expect(page.getByTestId('cal-current')).toContainText('Today')

    await page.getByTestId('cal-next-week').click()
    await expect(page.getByTestId(`cal-day-${plusDaysISO(7)}`)).toHaveClass(/is-selected/)

    await page.getByTestId('cal-prev-week').click()
    await expect(page.getByTestId(`cal-day-${todayISO}`)).toHaveClass(/is-selected/)
  })

  test('clicking a desk carries the selected day into the demo', async ({ page }) => {
    await page.getByTestId('cal-next-day').click()
    await page.getByTestId('plan-desk-207-1').click()
    await expect(page).toHaveURL(new RegExp(`spot=207-1&date=${plusDaysISO(1)}`))
    await expect(page.getByTestId('input-date')).toHaveValue(plusDaysISO(1))
  })

  test('availability is per day — a booking on one day leaves other days free', async ({ page }) => {
    // Book desk 208-1 for the whole of tomorrow, starting from the calendar.
    await page.getByTestId('cal-next-day').click()
    await page.getByTestId('plan-desk-208-1').click()
    await page.getByTestId('clear-demo').click()
    await page.getByTestId('input-name').fill('Dana')
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Booked!')

    await page.goto('/floorplan.html') // back to today
    await expect(page.getByTestId('plan-desk-208-1')).toHaveClass(/is-free/)
    await page.getByTestId('cal-next-day').click() // tomorrow
    await expect(page.getByTestId('plan-desk-208-1')).toHaveClass(/is-full/)
  })
})

test.describe('booking demo', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/demo.html')
    await page.getByTestId('clear-demo').click()
  })

  test('a desk booking defaults to the full day', async ({ page }) => {
    // No slot click needed: the full-day option is preselected for desks.
    const fullDay = page.locator('.slot-fullday')
    await expect(fullDay).toHaveClass(/is-selected/)
    await expect(page.getByTestId('book-btn')).toBeEnabled()
    await page.getByTestId('input-name').fill('Dana')
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('08:00–18:00')
    await expect(page.getByTestId('agenda-list')).toContainText('08:00–18:00')
  })

  test('the meeting room stays hourly with no preselected slot', async ({ page }) => {
    await page.goto('/demo.html?spot=212')
    await expect(page.locator('.slot-fullday')).toHaveCount(0)
    await expect(page.locator('.slot.is-selected')).toHaveCount(0)
    await expect(page.getByTestId('book-btn')).toBeDisabled()
  })

  test('a desk can still be booked for a single hour instead', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:not(.slot-fullday):enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('08:00–09:00')
  })

  test('books a free slot and shows it in the agenda', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Booked!')
    await expect(page.getByTestId('agenda-list')).toContainText('Dana')
  })

  test('prevents double-booking the same slot', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    const firstSlot = page.locator('.slot:enabled').first()
    const slotLabel = await firstSlot.textContent()
    await firstSlot.click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Booked!')

    // The booked slot is now disabled in the grid.
    await expect(page.locator('.slot', { hasText: slotLabel }).first()).toBeDisabled()

    // Same time at a different desk still works.
    await page.getByTestId('select-room').selectOption('206-1')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Booked!')
    await expect(page.getByTestId('agenda-list').locator('li')).toHaveCount(2)
  })

  test('rejects booking without a name', async ({ page }) => {
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('name')
    await expect(page.getByTestId('agenda-list')).toContainText('No bookings yet')
  })

  test('bookings survive a page reload', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await page.reload()
    await expect(page.getByTestId('agenda-list')).toContainText('Dana')
  })

  test('cancel removes a booking and frees the slot', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByTestId('agenda-list')).toContainText('No bookings yet')
    await expect(page.locator('.slot:disabled')).toHaveCount(0)
  })

  test('@mobile booking flow works on a phone viewport', async ({ page }) => {
    await page.getByTestId('input-name').fill('Dana')
    await page.locator('.slot:enabled').first().click()
    await page.getByTestId('book-btn').click()
    await expect(page.getByTestId('form-message')).toContainText('Booked!')
  })
})

test.describe('Book Now', () => {
  test('requires a name before booking', async ({ page }) => {
    await page.goto('/booknow.html')
    await page.getByTestId('book-now-btn').click()
    await expect(page.getByTestId('booknow-result')).toContainText(/name/i)
  })

  test('books the first free desk and confirms', async ({ page }) => {
    await page.goto('/booknow.html')
    await expect(page.getByTestId('booknow-free')).toContainText(/desks free today/)
    await page.getByTestId('booknow-name').fill('Dana')
    await page.getByTestId('book-now-btn').click()
    await expect(page.getByTestId('booknow-result')).toContainText(/booked/i)
    await expect(page.getByTestId('booknow-result')).toContainText('Desk 1')
  })
})

test.describe('Admin', () => {
  const save = async (locator) => { await locator.blur() }

  test('renaming a room is reflected on the floorplan', async ({ page }) => {
    await page.goto('/admin.html')
    const name = page.getByTestId('room-name-205')
    await name.fill('CEO Suite')
    await save(name)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('room-index')).toContainText('CEO Suite')
    await expect(page.getByTestId('plan-room-205')).toContainText('CEO Suite')
  })

  test('blocking a desk makes it unavailable on floorplan and in the demo', async ({ page }) => {
    await page.goto('/admin.html')
    await page.getByTestId('room-tab-206').click()
    await page.getByTestId('desk-block-206-1').check()
    // 205-1 stays free; verify the blocked one (206-1) propagates.
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-desk-206-1')).toHaveClass(/is-blocked/)
    await page.goto('/demo.html')
    await expect(page.getByTestId('select-room')).toContainText('unavailable')
  })

  test('changing a room capacity changes the desk count', async ({ page }) => {
    await page.goto('/admin.html')
    await page.getByTestId('room-tab-209').click()
    const cap = page.getByTestId('room-cap-209') // default 2 desks
    await cap.fill('4')
    await save(cap)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-room-209').locator('.plan-desk')).toHaveCount(4)
  })

  test('changing the office name updates the floorplan heading', async ({ page }) => {
    await page.goto('/admin.html')
    const office = page.getByTestId('admin-office-name')
    await office.fill('Develeap HQ')
    await save(office)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('office-name')).toHaveText('Develeap HQ office')
  })

  test('reset restores defaults', async ({ page }) => {
    page.on('dialog', (d) => d.accept())
    await page.goto('/admin.html')
    const name = page.getByTestId('room-name-205')
    await name.fill('Temp')
    await save(name)
    await page.getByTestId('admin-reset').click()
    await expect(page.getByTestId('room-name-205')).toHaveValue('Room 205')
  })

  test('dragging a room on the map repositions it (x input updates)', async ({ page }) => {
    await page.goto('/admin.html')
    const before = await page.getByTestId('room-x-205').inputValue()
    const room = page.getByTestId('admin-map-205')
    const box = await room.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 10, { steps: 6 })
    await page.mouse.up()
    await expect(page.getByTestId('room-x-205')).not.toHaveValue(before)
  })
})

test.describe('Admin — floor builder', () => {
  const save = async (locator) => { await locator.blur() }

  test('adding a room shows it on the map and the floorplan', async ({ page }) => {
    await page.goto('/admin.html')
    await page.getByTestId('admin-add-room').click()
    // First custom room is c1; it becomes the selected, editable room.
    await expect(page.getByTestId('room-tab-c1')).toBeVisible()
    await expect(page.getByTestId('admin-map-c1')).toBeVisible()
    const name = page.getByTestId('room-name-c1')
    await name.fill('Innovation Lab')
    await save(name)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-room-c1')).toContainText('Innovation Lab')
  })

  test('a community table books per seat and a seat is bookable', async ({ page }) => {
    await page.goto('/admin.html')
    await page.getByTestId('admin-add-room').click()
    await page.getByTestId('room-kind-c1').selectOption('community')
    await page.getByTestId('table-shape-c1').selectOption('round')
    const cap = page.getByTestId('room-cap-c1')
    await cap.fill('5')
    await save(cap)
    // Five bookable seats appear in the editor and on the floorplan.
    await expect(page.getByTestId('desk-name-c1-1')).toBeVisible()
    await expect(page.getByTestId('desk-name-c1-5')).toBeVisible()
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-room-c1').locator('.plan-desk')).toHaveCount(5)
    // Seat 1 carries through to the demo as a bookable spot.
    await page.getByTestId('plan-desk-c1-1').click()
    await expect(page.getByTestId('select-room')).toHaveValue('c1-1')
  })

  test('changing the table shape updates the table on the floorplan', async ({ page }) => {
    await page.goto('/admin.html')
    await page.getByTestId('admin-add-room').click()
    await page.getByTestId('room-kind-c1').selectOption('community')
    await page.getByTestId('table-shape-c1').selectOption('square')
    await page.goto('/floorplan.html')
    // A square table renders as a <rect class="plan-furniture"> inside the room.
    await expect(page.getByTestId('plan-room-c1').locator('rect.plan-furniture')).toHaveCount(1)
  })

  test('deleting a room removes it from the floorplan', async ({ page }) => {
    page.on('dialog', (d) => d.accept())
    await page.goto('/admin.html')
    await page.getByTestId('admin-add-room').click()
    await expect(page.getByTestId('admin-map-c1')).toBeVisible()
    await page.getByTestId('room-delete-c1').click()
    await expect(page.getByTestId('admin-map-c1')).toHaveCount(0)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-room-c1')).toHaveCount(0)
  })
})

test.describe('Admin — desk positioning & rotation', () => {
  const save = async (locator) => { await locator.blur() }

  test('rotating a desk is reflected on the floorplan', async ({ page }) => {
    await page.goto('/admin.html') // room 205 selected by default
    const rot = page.getByTestId('desk-rot-205-1')
    await rot.fill('90')
    await save(rot)
    await page.goto('/floorplan.html')
    await expect(page.getByTestId('plan-desk-205-1')).toHaveAttribute('transform', /rotate\(90/)
  })

  test('dragging a desk on the map repositions it', async ({ page }) => {
    await page.goto('/admin.html')
    const desk = page.getByTestId('admin-desk-205-1')
    const before = await desk.getAttribute('x')
    const box = await desk.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2 + 20, { steps: 6 })
    await page.mouse.up()
    await expect(page.getByTestId('admin-desk-205-1')).not.toHaveAttribute('x', before ?? '')
  })

  test('reset position clears a desk override', async ({ page }) => {
    await page.goto('/admin.html')
    const rot = page.getByTestId('desk-rot-205-1')
    await rot.fill('45')
    await save(rot)
    await expect(page.getByTestId('desk-reset-205-1')).toBeEnabled()
    await page.getByTestId('desk-reset-205-1').click()
    await expect(page.getByTestId('desk-rot-205-1')).toHaveValue('0')
    await expect(page.getByTestId('desk-reset-205-1')).toBeDisabled()
  })
})
