import { drawButterfly, butterflySprites, PALETTES, SPRITE_EXT, SPRITE_FRAMES, type Palette } from './butterfly';

export interface Point {
  x: number;
  y: number;
}

export interface SwarmOptions {
  canvas: HTMLCanvasElement;
  /** Puntos donde se posan las mariposas (en px del canvas). */
  targets?: (w: number, h: number) => Point[] | Promise<Point[]>;
  /** Tamaño (largo de ala) de las mariposas que forman la figura. */
  size?: (w: number, h: number) => number;
  /** Cantidad de mariposas que vuelan libres. */
  free?: number;
  freeSize?: (w: number, h: number) => number;
  /** Elemento que escucha el dedo/mouse para dispersarlas. */
  pointerTarget?: HTMLElement | Window | null;
  stars?: boolean;
  alpha?: number;
  /** Retraso máximo de entrada en segundos. */
  maxDelay?: number;
}

interface Bug {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  pal: Palette;
  phase: number;
  rate: number;
  ph: number;
  delay: number;
  angle: number;
  free: boolean;
  wander: number;
  sprites: HTMLCanvasElement[];
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0];

export function createSwarm(opts: SwarmOptions) {
  const { canvas } = opts;
  const ctx = canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const alpha = opts.alpha ?? 1;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let bugs: Bug[] = [];
  let stars: { x: number; y: number; r: number; ph: number }[] = [];
  let t = 0;
  let last = 0;
  let raf = 0;
  let visible = false;
  let built = false;
  const pointer = { x: -9999, y: -9999, active: false };

  function spawnOffscreen(b: Bug) {
    const left = Math.random() < 0.5;
    b.x = left ? rand(-120, -30) : W + rand(30, 120);
    b.y = rand(H * 0.1, H * 0.9);
    b.vx = left ? rand(2, 4) : -rand(2, 4);
    b.vy = rand(-1, 1);
  }

  function newWanderTarget(b: Bug) {
    const m = 40;
    b.tx = rand(m, W - m);
    b.ty = rand(m, H - m);
    b.wander = rand(3, 7);
  }

  function makeBug(free: boolean, size: number): Bug {
    const b: Bug = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      tx: 0,
      ty: 0,
      size,
      pal: pick(PALETTES),
      phase: rand(0, 6.28),
      rate: rand(0.8, 1.25),
      ph: rand(0, 100),
      delay: free ? rand(0.3, 2) : rand(0, opts.maxDelay ?? 2.6),
      angle: 0,
      free,
      wander: 0,
      sprites: [],
    };
    spawnOffscreen(b);
    if (free) newWanderTarget(b);
    return b;
  }

  async function layout() {
    // En celular basta con 1.5x: el canvas ocupa toda la pantalla y cada pixel cuesta
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 600 ? 1.5 : 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pts = opts.targets ? await opts.targets(W, H) : [];
    const size = opts.size?.(W, H) ?? 8;
    const freeSize = opts.freeSize?.(W, H) ?? size * 1.6;

    if (!built) {
      bugs = pts.map(() => makeBug(false, size * rand(0.75, 1.25)));
      for (let i = 0; i < (opts.free ?? 0); i++) bugs.push(makeBug(true, freeSize * rand(0.85, 1.15)));
      built = true;
    }
    // Sprites: uno por paleta y grupo, al tamaño más grande del grupo
    const figRes = size * 1.25 * dpr;
    const freeRes = freeSize * 1.15 * dpr;
    for (const b of bugs) b.sprites = butterflySprites(b.pal, b.free ? freeRes : figRes);
    // (Re)asignar destinos
    let i = 0;
    for (const b of bugs) {
      if (b.free) {
        newWanderTarget(b);
        continue;
      }
      const p = pts[i++ % Math.max(pts.length, 1)];
      if (p) {
        b.tx = p.x;
        b.ty = p.y;
      }
    }

    if (opts.stars) {
      const n = Math.round((W * H) / 9000);
      stars = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.6), ph: rand(0, 6.28) }));
    }

    if (reduced) staticFrame();
  }

  function staticFrame() {
    for (const b of bugs) {
      if (b.free) {
        b.x = b.tx;
        b.y = b.ty;
      } else {
        b.x = b.tx;
        b.y = b.ty;
      }
      b.angle = rand(-0.15, 0.15);
    }
    ctx.clearRect(0, 0, W, H);
    drawStars();
    for (const b of bugs) drawButterfly(ctx, b.x, b.y, b.size, b.angle, 0.75, b.pal, alpha);
  }

  function drawStars() {
    for (const s of stars) {
      const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ecd594';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function step(dt: number) {
    const f = dt * 60;
    const R = W < 600 ? 80 : 110;

    for (const b of bugs) {
      if (t < b.delay) continue;

      let k: number;
      let damp: number;
      let gx = b.tx;
      let gy = b.ty;
      const dx0 = b.tx - b.x;
      const dy0 = b.ty - b.y;
      const dist = Math.hypot(dx0, dy0);

      if (b.free) {
        b.wander -= dt;
        if (b.wander <= 0 || dist < 30) newWanderTarget(b);
        gx += Math.sin(t * 1.1 + b.ph) * 40;
        gy += Math.cos(t * 0.9 + b.ph) * 30;
        k = 0.0016;
        damp = 0.965;
      } else {
        // Vaivén mientras vuela, que se apaga al llegar
        const wob = Math.min(1, dist / 160);
        gx += Math.sin(t * 1.7 + b.ph) * 30 * wob + Math.sin(t * 2.3 + b.ph) * 0.6;
        gy += Math.cos(t * 1.3 + b.ph) * 24 * wob + Math.cos(t * 1.9 + b.ph) * 0.6;
        k = 0.006;
        damp = 0.92;
      }

      b.vx += (gx - b.x) * k * f;
      b.vy += (gy - b.y) * k * f;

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

      const dmp = Math.pow(damp, f);
      b.vx *= dmp;
      b.vy *= dmp;
      const sp = Math.hypot(b.vx, b.vy);
      const max = b.free ? 4 : 9;
      if (sp > max) {
        b.vx *= max / sp;
        b.vy *= max / sp;
      }
      b.x += b.vx * f;
      b.y += b.vy * f;

      // Aleteo: rápido al volar, lento al posarse
      const speed = Math.hypot(b.vx, b.vy);
      const flap = speed > 0.6 || b.free ? 24 : 2.5 + speed * 14;
      b.phase += flap * b.rate * dt;

      // Orientación: hacia donde vuela, o casi derecha cuando está posada
      const target = speed > 0.45 ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : Math.sin(t * 0.8 + b.ph) * 0.15;
      let da = target - b.angle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      b.angle += da * Math.min(1, 0.12 * f);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (stars.length) drawStars();
    ctx.globalAlpha = alpha;
    const lastFrame = SPRITE_FRAMES - 1;
    for (const b of bugs) {
      if (t < b.delay) continue;
      const open = 0.5 + 0.5 * Math.sin(b.phase);
      const img = b.sprites[Math.round(open * lastFrame)];
      const c = Math.cos(b.angle) * dpr;
      const s = Math.sin(b.angle) * dpr;
      ctx.setTransform(c, s, -s, c, b.x * dpr, b.y * dpr);
      const e = SPRITE_EXT * b.size;
      ctx.drawImage(img, -e, -e, e * 2, e * 2);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    t += dt;
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function updateRunning() {
    const shouldRun = visible && !document.hidden && !reduced && W > 0;
    if (shouldRun && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  // ---------- Eventos ----------
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      updateRunning();
    },
    { threshold: 0 },
  );
  io.observe(canvas);
  document.addEventListener('visibilitychange', updateRunning);

  let resizeTimer = 0;
  let lastW = 0;
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // Ignora cambios mínimos de alto (barra del navegador en celular)
    if (built && Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 120) return;
    lastW = w;
    lastH = h;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(async () => {
      await layout();
      updateRunning();
    }, built ? 200 : 0);
  });
  ro.observe(canvas);

  const pt = opts.pointerTarget;
  if (pt && !reduced) {
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.active = true;
    };
    const leave = () => {
      pointer.active = false;
    };
    pt.addEventListener('pointermove', move as EventListener, { passive: true });
    pt.addEventListener('pointerdown', move as EventListener, { passive: true });
    pt.addEventListener('pointerleave', leave);
    pt.addEventListener('pointerup', (e) => {
      if ((e as PointerEvent).pointerType !== 'mouse') leave();
    });
    pt.addEventListener('pointercancel', leave);
  }
}

/** Puntos dentro de un texto dibujado en un canvas oculto, repartidos de forma pareja. */
export function textPoints(
  text: string,
  font: string,
  cx: number,
  cy: number,
  w: number,
  h: number,
  count: number,
  strokeWidth = 0,
): Point[] {
  const off = document.createElement('canvas');
  off.width = Math.ceil(w);
  off.height = Math.ceil(h);
  const c = off.getContext('2d', { willReadFrequently: true })!;
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#000';
  c.strokeStyle = '#000';
  c.lineJoin = 'round';
  c.fillText(text, cx, cy);
  if (strokeWidth) {
    c.lineWidth = strokeWidth;
    c.strokeText(text, cx, cy);
  }
  const data = c.getImageData(0, 0, off.width, off.height).data;
  const candidates: Point[] = [];
  const stepPx = 2;
  for (let y = 0; y < off.height; y += stepPx) {
    for (let x = 0; x < off.width; x += stepPx) {
      if (data[(y * off.width + x) * 4 + 3] > 128) candidates.push({ x, y });
    }
  }
  // Mezclar
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  // Distancia mínima entre mariposas: se va reduciendo hasta lograr la cantidad
  let minD = Math.sqrt(candidates.length * stepPx * stepPx / count) * 1.1;
  let chosen: Point[] = [];
  for (let iter = 0; iter < 8; iter++) {
    chosen = [];
    const md2 = minD * minD;
    for (const p of candidates) {
      if (chosen.length >= count) break;
      let ok = true;
      for (const q of chosen) {
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        if (dx * dx + dy * dy < md2) {
          ok = false;
          break;
        }
      }
      if (ok) chosen.push(p);
    }
    if (chosen.length >= count) break;
    minD *= 0.85;
  }
  return chosen;
}

/** Puntos sobre el contorno de un corazón. */
export function heartPoints(cx: number, cy: number, scale: number, count: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3;
    const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    pts.push({ x: cx + x * scale, y: cy + y * scale });
  }
  return pts;
}
