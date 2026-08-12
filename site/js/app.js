// Shared site behavior: mobile nav + logged-in nav state.
import { AuthStore } from './auth.js?v=g6'

const toggle = document.querySelector('.nav-toggle')
const links = document.querySelector('.nav-links')
if (toggle && links) {
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('is-open')
    toggle.setAttribute('aria-expanded', String(open))
  })
}

const auth = new AuthStore(window.localStorage)
const authSlot = document.querySelector('.auth-slot')
const user = auth.currentUser()
if (authSlot && user) {
  authSlot.innerHTML = ''
  const greeting = document.createElement('span')
  greeting.className = 'nav-greeting'
  greeting.dataset.testid = 'nav-greeting'
  greeting.textContent = `Hi, ${user.name}`
  const logout = document.createElement('button')
  logout.type = 'button'
  logout.className = 'btn btn-ghost'
  logout.dataset.testid = 'nav-logout'
  logout.textContent = 'Log out'
  logout.addEventListener('click', () => {
    auth.logout()
    window.location.reload()
  })
  authSlot.append(greeting, logout)
}

// Cinematic scroll-reveal: fade/slide elements in as they enter the viewport.
const reveals = document.querySelectorAll('.reveal')
if (reveals.length) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in')
          io.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12 },
  )
  reveals.forEach((r) => io.observe(r))
}
