import { butterflySprites, PALETTES, SPRITE_EXT, SPRITE_FRAMES } from './butterfly';

/**
 * Mariposas que vuelan libres por todo el sitio.
 * Cada una es un canvas pequeño que se mueve con transform (lo hace la GPU), en lugar de
 * redibujar un canvas del tamaño de la pantalla en cada cuadro, que en celular traba el scroll.
 */
export function createFloaters(container: HTMLElement, count: number, size: number, alpha = 0.92) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  let W = window.innerWidth;
  let H = window.innerHeight;
  const pointer = { x: -9999, y: -9999, active: false };

  const bugs = Array.from({ length: count }, () => {
    const s = size * rand(0.85, 1.15);
    const half = SPRITE_EXT * s; // medio lado del cuadro en px CSS
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(half * 2 * dpr);
    c.style.width = c.style.height = `${half * 2}px`;
    c.style.opacity = String(alpha);
    container.appendChild(c);
    const left = Math.random() < 0.5;
    return {
      el: c,
      ctx: c.getContext('2d')!,
      sprites: butterflySprites(PALETTES[(Math.random() * PALETTES.length) | 0], s * dpr),
      half,
      frame: -1,
      x: left ? rand(-120, -30) : W + rand(30, 120),
      y: rand(H * 0.1, H * 0.9),
      vx: left ? rand(2, 4) : -rand(2, 4),
      vy: rand(-1, 1),
      tx: 0,
      ty: 0,
      wander: 0,
      phase: rand(0, 6.28),
      rate: rand(0.8, 1.25),
      ph: rand(0, 100),
      angle: 0,
      delay: rand(0.3, 2),
    };
  });
  type Bug = (typeof bugs)[number];

  function newTarget(b: Bug) {
    b.tx = rand(40, W - 40);
    b.ty = rand(40, H - 40);
    b.wander = rand(3, 7);
  }
  bugs.forEach(newTarget);

  function paint(b: Bug, open: number) {
    const f = Math.round(open * (SPRITE_FRAMES - 1));
    if (f !== b.frame) {
      b.frame = f;
      b.ctx.clearRect(0, 0, b.el.width, b.el.height);
      b.ctx.drawImage(b.sprites[f], 0, 0, b.el.width, b.el.height);
    }
    b.el.style.transform = `translate3d(${(b.x - b.half).toFixed(1)}px,${(b.y - b.half).toFixed(1)}px,0) rotate(${b.angle.toFixed(3)}rad)`;
  }

  if (reduced) {
    for (const b of bugs) {
      b.x = b.tx;
      b.y = b.ty;
      paint(b, 0.75);
    }
    return;
  }

  let t = 0;
  let last = 0;
  let raf = 0;

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    t += dt;
    const f = dt * 60;
    const R = W < 600 ? 80 : 110;
    for (const b of bugs) {
      if (t < b.delay) continue;
      b.wander -= dt;
      if (b.wander <= 0 || Math.hypot(b.tx - b.x, b.ty - b.y) < 30) newTarget(b);
      const gx = b.tx + Math.sin(t * 1.1 + b.ph) * 40;
      const gy = b.ty + Math.cos(t * 0.9 + b.ph) * 30;
      b.vx += (gx - b.x) * 0.0016 * f;
      b.vy += (gy - b.y) * 0.0016 * f;
      if (pointer.active) {
        const px = b.x - pointer.x;
        const py = b.y - pointer.y;
        const d = Math.hypot(px, py);
        if (d < R && d > 0.01) {
          const push = (1 - d / R) * 2.4 * f;
          b.vx += (px / d) * push;
          b.vy += (py / d) * push;
        }
      }
      const dmp = Math.pow(0.965, f);
      b.vx *= dmp;
      b.vy *= dmp;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 4) {
        b.vx *= 4 / sp;
        b.vy *= 4 / sp;
      }
      b.x += b.vx * f;
      b.y += b.vy * f;
      b.phase += 24 * b.rate * dt;
      const target = sp > 0.45 ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : Math.sin(t * 0.8 + b.ph) * 0.15;
      let da = target - b.angle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      b.angle += da * Math.min(1, 0.12 * f);
      paint(b, 0.5 + 0.5 * Math.sin(b.phase));
    }
    raf = requestAnimationFrame(frame);
  }

  function update() {
    if (!document.hidden && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (document.hidden && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  document.addEventListener('visibilitychange', update);
  update();

  window.addEventListener('resize', () => {
    W = window.innerWidth;
    H = window.innerHeight;
  });
  const move = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  };
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', move, { passive: true });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') pointer.active = false;
  });
  window.addEventListener('pointercancel', () => (pointer.active = false));
  document.documentElement.addEventListener('pointerleave', () => (pointer.active = false));
}

/**
 * Versión para pantallas táctiles: el vuelo es una animación de transform (Web Animations API)
 * y el aleteo una animación CSS. Ambas corren en el compositor del navegador, así que siguen
 * fluidas aunque el celular esté ocupado con el scroll o cargando fotos.
 */
export function createCompositorFloaters(container: HTMLElement, count: number, size: number, alpha = 0.92) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const items: { el: HTMLElement; half: number; anim?: Animation }[] = [];

  for (let i = 0; i < count; i++) {
    const s = size * rand(0.85, 1.15);
    const half = SPRITE_EXT * s;
    const wrap = document.createElement('div');
    wrap.className = 'fly';
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(half * 2 * dpr);
    c.style.width = c.style.height = `${half * 2}px`;
    c.style.opacity = String(alpha);
    c.className = 'flap';
    c.style.animationDuration = `${rand(0.11, 0.16).toFixed(3)}s`;
    c.style.animationDelay = `${-rand(0, 0.2).toFixed(3)}s`;
    const sprites = butterflySprites(PALETTES[(Math.random() * PALETTES.length) | 0], s * dpr);
    c.getContext('2d')!.drawImage(sprites[SPRITE_FRAMES - 1], 0, 0, c.width, c.height);
    wrap.appendChild(c);
    container.appendChild(wrap);
    items.push({ el: wrap, half });
  }

  // Recorrido cerrado y suave (Catmull-Rom) por puntos al azar dentro de la pantalla
  function path(W: number, H: number, half: number): Keyframe[] {
    const n = 6;
    const pts = Array.from({ length: n }, () => ({ x: rand(30, W - 30), y: rand(60, H - 60) }));
    const at = (k: number) => pts[((k % n) + n) % n];
    const samples: { x: number; y: number }[] = [];
    const per = 14;
    for (let k = 0; k < n; k++) {
      const p0 = at(k - 1), p1 = at(k), p2 = at(k + 1), p3 = at(k + 2);
      for (let j = 0; j < per; j++) {
        const t = j / per, t2 = t * t, t3 = t2 * t;
        const f = (a: number, b: number, c: number, d: number) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        samples.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    samples.push(samples[0]);
    // Distancias para repartir el tiempo de forma pareja (velocidad constante)
    const d = [0];
    for (let k = 1; k < samples.length; k++)
      d.push(d[k - 1] + Math.hypot(samples[k].x - samples[k - 1].x, samples[k].y - samples[k - 1].y));
    const total = d[d.length - 1] || 1;
    let prevAngle = 0;
    return samples.map((p, k) => {
      const q = samples[Math.min(k + 1, samples.length - 1)];
      const r = samples[Math.max(k - 1, 0)];
      let a = Math.atan2(q.y - r.y, q.x - r.x) + Math.PI / 2;
      // Girar siempre por el camino corto (sin vueltas completas)
      while (a - prevAngle > Math.PI) a -= Math.PI * 2;
      while (a - prevAngle < -Math.PI) a += Math.PI * 2;
      prevAngle = a;
      return {
        offset: d[k] / total,
        transform: `translate3d(${(p.x - half).toFixed(1)}px,${(p.y - half).toFixed(1)}px,0) rotate(${a.toFixed(3)}rad)`,
      };
    }).map((k, idx, arr) => (idx === arr.length - 1 ? { ...k, offset: 1 } : k)) as Keyframe[];
  }

  function start() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    for (const it of items) {
      it.anim?.cancel();
      if (reduced) {
        it.el.style.transform = `translate3d(${rand(30, W - 30)}px,${rand(60, H - 60)}px,0)`;
        continue;
      }
      const kf = path(W, H, it.half);
      const len = W * 2.2 + H * 1.2; // longitud aproximada del recorrido
      const duration = (len / rand(55, 80)) * 1000;
      it.anim = it.el.animate(kf, { duration, iterations: Infinity, delay: -rand(0, duration), easing: 'linear' });
    }
  }
  start();

  // Al girar el celular o cambiar el ancho, rehacer los recorridos (no por la barra del navegador)
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - lastW) < 2) return;
    lastW = window.innerWidth;
    start();
  });
}
