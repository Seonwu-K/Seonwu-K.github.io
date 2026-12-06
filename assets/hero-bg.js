// Intro background: a barely visible dot grid that the cursor lights up like a torch.
// Kept faint on purpose so the name and line stay in front. Without a mouse the light wanders by itself.
(() => {
  const canvas = document.querySelector('.hero-bg');
  if (!canvas || !canvas.getContext) return;
  const hero = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const GAP = 26;        // distance between dots
  const BASE_A = 0.12;   // dot alpha outside the light
  const LIGHT_A = 0.8;   // extra alpha at the centre of the light
  const R = 210;         // light radius
  const TWINKLE = 0.12;  // chance per frame that one dot starts to twinkle

  let w = 0, h = 0, dpr = 1, mouse = null, color = '94,234,212', running = false, visible = true, raf = 0;
  let cols = 0, rows = 0, ox = 0, oy = 0, twinkles = [], lx = 0, ly = 0, t = 0;
  const rgba = a => `rgba(${color},${a})`;
  const rand = (a, b) => a + Math.random() * (b - a);

  function readColor() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const m = v.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); color = `${n >> 16},${(n >> 8) & 255},${n & 255}`; }
  }
  function resize() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.floor(w / GAP); rows = Math.floor(h / GAP);
    ox = (w - (cols - 1) * GAP) / 2; oy = (h - (rows - 1) * GAP) / 2;
    lx = w * .5; ly = h * .5; twinkles = [];
    if (!running) draw();
  }
  function step() {
    t++;
    const tx = mouse ? mouse.x : w * .5 + Math.sin(t * .0042) * w * .34;
    const ty = mouse ? mouse.y : h * .5 + Math.sin(t * .0061 + 1) * h * .3;
    const ease = mouse ? .12 : .04;
    lx += (tx - lx) * ease; ly += (ty - ly) * ease;
    if (Math.random() < TWINKLE) twinkles.push({ i: Math.floor(rand(0, cols)), j: Math.floor(rand(0, rows)), age: 0, life: rand(60, 140) });
    twinkles.forEach(q => q.age++);
    twinkles = twinkles.filter(q => q.age < q.life);
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    const tw = new Map(twinkles.map(q => [q.i * 10000 + q.j, Math.sin(Math.PI * q.age / q.life)]));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = ox + i * GAP, y = oy + j * GAP, d = Math.hypot(x - lx, y - ly);
      const light = d < R ? Math.pow(1 - d / R, 2) : 0, sp = tw.get(i * 10000 + j) || 0;
      ctx.fillStyle = rgba(BASE_A + light * LIGHT_A + sp * .32);
      ctx.beginPath(); ctx.arc(x, y, 1 + light * .9 + sp * .5, 0, Math.PI * 2); ctx.fill();
    }
  }
  function loop() {
    if (!running) return;
    step(); draw();
    raf = requestAnimationFrame(loop);
  }
  function sync() {
    const should = visible && !document.hidden && !reduce.matches;
    if (should && !running) { running = true; raf = requestAnimationFrame(loop); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); draw(); }
  }

  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  hero.addEventListener('pointerleave', () => { mouse = null; });
  new MutationObserver(() => { readColor(); if (!running) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener && reduce.addEventListener('change', sync);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero); else addEventListener('resize', resize);

  readColor(); resize(); sync();
})();
