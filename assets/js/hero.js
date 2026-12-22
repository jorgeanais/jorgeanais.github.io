/* Hero image: portrait over Omega Centauri, reduced to a few colours with ordered
   (Bayer) dithering. The slider and dragging on the image change its brightness and
   contrast, like the colorbar in an astronomical image viewer. */
{
  const canvas = document.getElementById('hero-canvas')
  const slider = document.getElementById('stretch')
  const ctx = canvas.getContext('2d')

  const PALETTES = {
    // "inferno" from the page background (0.10) up to 1.0
    dark: { sky: ['#160b39', '#420a68', '#6a176e', '#932667', '#bc3754', '#dd513a', '#f98e09', '#fcffa4'] },
    // inverted plate: the sky goes from paper to ink, the portrait from ink to paper
    light: { sky: ['#e3e2df', '#c8c4cf', '#a59db6', '#7f749a', '#5a4b7c', '#3a2a60', '#1b0c41', '#1b0c41'] }
  }
  PALETTES.dark.face = PALETTES.dark.sky
  PALETTES.light.face = [...PALETTES.light.sky.slice(0, 7)].reverse()

  const BAYER = (() => {
    let m = [[0]]
    while (m.length < 8) {
      const n = m.length
      m = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) =>
        4 * m[y % n][x % n] + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]))
    }
    return m.flat().map(v => (v + .5) / 64)
  })()

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })

  let images, w = 0, h = 0, sky, face, mask, contrast = 1, rows = Infinity

  // Draw one source image to a scratch canvas and read back a single channel
  function sample(img, sx, sy, sw, sh, dx, dy, dw, dh) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
    const d = x.getImageData(0, 0, w, h).data
    return Float32Array.from({ length: w * h }, (_, i) => d[i * 4] / 255)
  }

  function layout() {
    const box = canvas.getBoundingClientRect()
    const narrow = box.width <= 760
    const cell = narrow ? 2 : 3
    const nw = Math.ceil(box.width / cell), nh = Math.ceil(box.height / cell)
    if (!nw || !nh || (nw === w && nh === h)) return
    w = canvas.width = nw; h = canvas.height = nh
    const size = Math.round(narrow ? w : Math.min(h * .97, w * .56))
    const left = w - size, top = h - size + 3 // sit just past the lower edge
    const s = images.sky, p = images.portrait
    const skySize = Math.max(narrow ? w * 1.5 : w * .8, h * 1.1)
    const cx = left + size * (narrow ? .5 : .42), cy = top + size * .25
    sky = sample(s, 0, 0, s.width, s.height, cx - skySize / 2, cy - skySize / 2, skySize, skySize)
    face = sample(p, 0, 0, p.width / 2, p.height, left, top, size, size)
    mask = sample(p, p.width / 2, 0, p.width / 2, p.height, left, top, size, size)
    // Let the stars thin out away from the cluster, so the text stays readable
    const reach = narrow ? w * .8 : w * .52
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - cx, (y - cy) * (narrow ? 1.2 : 1)) / reach
      sky[y * w + x] *= Math.max(0, 1 - r * r)
      // and let the ground dissolve at the left edge of the cut-out
      if (x >= left) mask[y * w + x] *= Math.min(1, (x - left) / (size * .16))
    }
  }

  function draw() {
    if (!sky) return
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
    const pal = PALETTES[theme]
    const skyC = pal.sky.map(rgb), faceC = pal.face.map(rgb)
    const bias = slider.value / 100
    const out = ctx.createImageData(w, h), d = out.data
    const end = Math.min(h, rows)
    for (let y = 0; y < end; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, t = BAYER[(y & 7) * 8 + (x & 7)]
      const isFace = mask[i] > t
      const set = isFace ? faceC : skyC
      let v = isFace ? face[i] * .92 : (sky[i] * 1.5 - .16)
      // keep empty sky empty when the image is brightened
      v = isFace ? (v - .5) * contrast + .5 + bias : v * contrast * (1 + bias * 1.6)
      const c = set[Math.max(0, Math.min(set.length - 1, Math.floor(v * (set.length - 1) + t)))]
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255
    }
    ctx.putImageData(out, 0, 0)
    const n = skyC.length
    slider.parentElement.style.setProperty('--ramp', `linear-gradient(90deg, ${pal.sky.map((c, k) =>
      `${c} ${k / n * 100}% ${(k + 1) / n * 100}%`).join(', ')})`)
  }

  slider.addEventListener('input', draw)
  document.addEventListener('themechange', draw)

  // Drag: left/right changes brightness, up/down changes contrast. Double-click resets.
  let from = null
  canvas.addEventListener('pointerdown', e => {
    from = { x: e.clientX, y: e.clientY, bias: +slider.value, contrast }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', e => {
    if (!from) return
    slider.value = from.bias + (e.clientX - from.x) / 5
    if (e.pointerType === 'mouse') contrast = Math.max(.4, Math.min(4, from.contrast * Math.exp((from.y - e.clientY) / 250)))
    draw()
  })
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { from = null })
  canvas.addEventListener('dblclick', () => { slider.value = 0; contrast = 1; draw() })

  Promise.all([load(window.HERO_DATA.sky), load(window.HERO_DATA.portrait)]).then(([a, b]) => {
    images = { sky: a, portrait: b }
    layout()
    const resize = new ResizeObserver(() => { layout(); draw() })
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(); resize.observe(canvas); return }
    // First view: the image reads out row by row, like a CCD
    const start = performance.now()
    const step = now => {
      const k = (now - start) / 1100
      rows = k < 1 ? Math.floor(k * h) : Infinity
      draw()
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    resize.observe(canvas)
  })
}
