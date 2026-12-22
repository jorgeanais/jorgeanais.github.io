const root = document.documentElement
// localStorage can be unavailable (private windows): never let that break the page
const store = {
  get(key) { try { return localStorage.getItem(key) } catch (e) { return null } },
  set(key, value) { try { localStorage.setItem(key, value) } catch (e) {} }
}

/* ===== Language (EN / ES) =====
   Write the English in the HTML and the Spanish in data-es (HTML allowed).
   Also available: data-es-alt for images and data-es-label for aria-label. */
const langButton = document.getElementById('lang-button')
const themeButton = document.getElementById('theme-button')
const nodes = [...document.querySelectorAll('[data-es]')].map(el => ({ el, en: el.innerHTML }))
const alts = [...document.querySelectorAll('[data-es-alt]')].map(el => ({ el, en: el.alt }))
const labels = [...document.querySelectorAll('[data-es-label]')].map(el => ({ el, en: el.getAttribute('aria-label') }))

function applyLanguage(lang) {
  const es = lang === 'es'
  nodes.forEach(({ el, en }) => { el.innerHTML = es ? el.dataset.es : en })
  alts.forEach(({ el, en }) => { el.alt = es ? el.dataset.esAlt : en })
  labels.forEach(({ el, en }) => { el.setAttribute('aria-label', es ? el.dataset.esLabel : en) })
  root.lang = lang
  // Both buttons name what you switch to
  langButton.textContent = es ? 'EN' : 'ES'
  langButton.setAttribute('aria-label', es ? 'Switch to English' : 'Cambiar a español')
  labelTheme()
  store.set('selected-lang', lang)
}
langButton.addEventListener('click', () => applyLanguage(root.lang === 'es' ? 'en' : 'es'))

/* ===== Theme ===== */
const isDark = () => root.dataset.theme !== 'light'
function labelTheme() {
  const es = root.lang === 'es'
  themeButton.textContent = isDark() ? (es ? 'Claro' : 'Light') : (es ? 'Oscuro' : 'Dark')
}
function updateWeatherWidget() {
  const meteogram = document.getElementById('meteogram-widget')
  if (meteogram) meteogram.src = isDark() ? meteogram.dataset.srcDark : meteogram.dataset.srcLight
}
themeButton.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark'
  store.set('selected-theme', root.dataset.theme)
  labelTheme()
  updateWeatherWidget()
  document.dispatchEvent(new Event('themechange'))
})

applyLanguage(store.get('selected-lang') === 'es' ? 'es' : 'en')
updateWeatherWidget()

/* ===== Highlight the current section in the menu ===== */
const links = [...document.querySelectorAll('.nav a[href^="#"]')]
if (links.length) {
  const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) links.forEach(a => a.classList.toggle('active', a.hash === '#' + entry.target.id))
  }), { rootMargin: '-45% 0px -50%' })
  document.querySelectorAll('section[id]').forEach(s => watcher.observe(s))
}

/* ===== Gallery viewer: a click shows the image here; without JS it opens the file ===== */
const list = document.getElementById('viewer-list')
if (list) {
  const frame = document.getElementById('viewer-link')
  const img = document.getElementById('viewer-img')
  list.addEventListener('click', e => {
    const a = e.target.closest('a')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    list.querySelector('[aria-current]').removeAttribute('aria-current')
    a.setAttribute('aria-current', 'true')
    const next = new Image()
    next.onload = () => {
      if (!a.hasAttribute('aria-current')) return // another object was picked meanwhile
      img.src = next.src
      img.alt = a.querySelector('b').textContent
      frame.href = a.href
      frame.classList.remove('readout')
      void frame.offsetWidth
      frame.classList.add('readout')
      if (innerWidth <= 760) frame.scrollIntoView({ block: 'start' })
    }
    next.src = a.dataset.web
  })
}

/* ===== Video: load YouTube only on request ===== */
const video = document.querySelector('[data-video]')
if (video) video.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  const frame = document.createElement('iframe')
  frame.src = `https://www.youtube-nocookie.com/embed/${video.dataset.video}?autoplay=1`
  frame.title = 'Bling Bling Universe'
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.allowFullscreen = true
  video.replaceWith(frame)
})
