import { AuthStore } from './auth.js?v=g6'

const auth = new AuthStore(window.localStorage)
const form = document.getElementById('login-form')
const email = document.getElementById('login-email')
const password = document.getElementById('login-password')
const message = document.getElementById('login-message')

form.addEventListener('submit', (e) => {
  e.preventDefault()
  try {
    const user = auth.login(email.value.trim(), password.value)
    message.textContent = `Welcome, ${user.name}! Taking you to the demo…`
    message.className = 'form-message ok'
    setTimeout(() => {
      window.location.href = 'demo.html'
    }, 600)
  } catch (err) {
    message.textContent = err.message
    message.className = 'form-message error'
  }
})
