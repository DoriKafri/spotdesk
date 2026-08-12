# SpotDesk — Whatspot-style Workplace Booking Site

A functional clone of www.whatspot.app's public site: same structure and feature set
(workplace booking for meeting rooms, desks, and parking), built with **original copy,
branding, and assets** — no copyrighted text or images are copied.

Target host: boomurl.com (static-only, ≤50 MB, ≤500 files) → vanilla HTML/CSS/JS, no build step.

## 1. Scope

- `index.html` — marketing homepage mirroring Whatspot's section structure:
  hero + CTAs, instant QR bookings, double-booking prevention, hot desks with
  floorplan, visitor booking, calendar overview, admin controls, pricing tiers,
  testimonials, footer.
- `demo.html` — working interactive booking demo: pick a room, pick a time slot,
  book it; conflicting bookings are rejected in real time (localStorage-backed).
- `js/booking-engine.js` — pure, dependency-free booking logic (TDD target).

## 2. Red/green (TDD) — Vitest

Write `tests/unit/booking-engine.test.js` FIRST, covering:

- `generateSlots(open, close, durationMin)` — slot count, boundaries, bad input
- `isOverlapping(a, b)` — overlap matrix incl. exact-touch boundaries
- `canBook(existing, candidate)` — rejects same-room conflicts, allows other rooms
- `validateBooking(b)` — requires name, room, valid times, end > start
- `BookingStore` — add/list/remove with injectable storage (no real localStorage in tests)

Process: run tests → confirm **RED** (module doesn't exist) → implement
`booking-engine.js` → run tests → confirm **GREEN**. No implementation before red.

## 3. E2E — Playwright

`tests/e2e/site.spec.js` against a local static server:

- Homepage: title, hero CTAs visible, all marketing sections render, nav links work
- Pricing: three tiers visible, monthly/annual toggle changes prices
- Demo flow: book a slot → confirmation visible → same slot now disabled →
  attempting the same slot in another tab-state is rejected (double-booking guard)
- Mobile (390×844): nav collapses to hamburger, hero CTA still clickable

## 4. Launch — boomurl.com

1. `POST /api/v1/keys/request` with user email → verification code via email
2. Read code from Gmail (connected MCP) → `POST /api/v1/keys` → `boom_sk_...`
3. `PUT /api/v1/sites/<name>` with all site files (JSON payload)
4. Smoke-check the live URL (fetch homepage + demo, verify content)

## 5. Definition of done

- All unit tests green; all e2e tests green (desktop + mobile project)
- Site live on boomurl with working demo
- Post-deploy smoke check passes
