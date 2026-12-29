/**
 * Motor del enjambre de mariposas, sin DOM: corre igual en el hilo principal o dentro
 * de un Web Worker con OffscreenCanvas (así la animación no compite con el scroll).
 */
import { butterflySprites, drawButterfly, PALETTES, SPRITE_EXT, SPRITE_FRAMES, type Palette } from './butterfly';

export interface Point {
  x: number;
  y: number;
}

export interface EngineConfig {
  free: number;
  stars: boolean;
  alpha: number;
  maxDelay: number;
  reduced: boolean;
  /** Celular: a 30 cuadros/s una vez que la figura ya se formó. */
  lowPower?: boolean;
}

export interface Layout {
  W: number;
  H: number;
  dpr: number;
  points: Point[];
  size: number;
  freeSize: number;
}

export type EngineMsg =
  | { type: 'layout'; layout: Layout }
  | { type: 'pointer'; x: number; y: number; active: boolean }
  | { type: 'run'; run: boolean };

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
  sprites: CanvasImageSource[];
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[(Math.random() * arr.length) | 0];

const g = globalThis as unknown as {
  requestAnimationFrame?: (cb: FrameRequestCallback) => number;
  cancelAnimationFrame?: (id: number) => void;
};
const raf = (cb: FrameRequestCallback): number =>
  g.requestAnimationFrame ? g.requestAnimationFrame(cb) : (setTimeout(() => cb(performance.now()), 16) as unknown as number);
const caf = (id: number) => (g.cancelAnimationFrame ? g.cancelAnimationFrame(id) : clearTimeout(id));

export function createEngine(canvas: HTMLCanvasElement | OffscreenCanvas, cfg: EngineConfig) {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let bugs: Bug[] = [];
  let stars: { x: number; y: number; r: number; ph: number }[] = [];
  let t = 0;
  let last = 0;
  let frameId = 0;
  let wantRun = false;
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
    b.tx = rand(40, W - 40);
    b.ty = rand(40, H - 40);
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
      delay: free ? rand(0.3, 2) : rand(0, cfg.maxDelay),
      angle: 0,
      free,
      wander: 0,
      sprites: [],
    };
    spawnOffscreen(b);
    if (free) newWanderTarget(b);
    return b;
  }

  function layout(l: Layout) {
    W = l.W;
    H = l.H;
    dpr = l.dpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!built) {
      bugs = l.points.map(() => makeBug(false, l.size * rand(0.75, 1.25)));
      for (let i = 0; i < cfg.free; i++) bugs.push(makeBug(true, l.freeSize * rand(0.85, 1.15)));
      built = true;
    }
    const figRes = l.size * 1.25 * dpr;
    const freeRes = l.freeSize * 1.15 * dpr;
    let i = 0;
    for (const b of bugs) {
      b.sprites = butterflySprites(b.pal, b.free ? freeRes : figRes);
      if (b.free) {
        newWanderTarget(b);
        continue;
      }
      const p = l.points[i++ % Math.max(l.points.length, 1)];
      if (p) {
        b.tx = p.x;
        b.ty = p.y;
      }
    }

    if (cfg.stars) {
      const n = Math.round((W * H) / (W < 600 ? 14000 : 9000));
      stars = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.6), ph: rand(0, 6.28) }));
    }

    if (cfg.reduced) staticFrame();
    else draw();
    sync();
  }

  function staticFrame() {
    for (const b of bugs) {
      b.x = b.tx;
      b.y = b.ty;
      b.angle = rand(-0.15, 0.15);
    }
    ctx.clearRect(0, 0, W, H);
    drawStars();
    for (const b of bugs) drawButterfly(ctx, b.x, b.y, b.size, b.angle, 0.75, b.pal, cfg.alpha);
  }

  function drawStars() {
    ctx.fillStyle = '#ecd594';
    for (const s of stars) {
      ctx.globalAlpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph));
      ctx.fillRect(s.x - s.r * 0.7, s.y - s.r * 0.7, s.r * 1.4, s.r * 1.4);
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
      const dist = Math.hypot(b.tx - b.x, b.ty - b.y);

      if (b.free) {
        b.wander -= dt;
        if (b.wander <= 0 || dist < 30) newWanderTarget(b);
        gx += Math.sin(t * 1.1 + b.ph) * 40;
        gy += Math.cos(t * 0.9 + b.ph) * 30;
        k = 0.0016;
        damp = 0.965;
      } else {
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

      const speed = Math.hypot(b.vx, b.vy);
      const flap = speed > 0.6 || b.free ? 24 : 2.5 + speed * 14;
      b.phase += flap * b.rate * dt;

      const target = speed > 0.45 ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : Math.sin(t * 0.8 + b.ph) * 0.15;
      let da = target - b.angle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      b.angle += da * Math.min(1, 0.12 * f);
    }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (stars.length) drawStars();
    ctx.globalAlpha = cfg.alpha;
    const lastFrame = SPRITE_FRAMES - 1;
    for (const b of bugs) {
      if (t < b.delay || !b.sprites.length) continue;
      const open = 0.5 + 0.5 * Math.sin(b.phase);
      const c = Math.cos(b.angle) * dpr;
      const s = Math.sin(b.angle) * dpr;
      ctx.setTransform(c, s, -s, c, b.x * dpr, b.y * dpr);
      const e = SPRITE_EXT * b.size;
      ctx.drawImage(b.sprites[Math.round(open * lastFrame)], -e, -e, e * 2, e * 2);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
  }

  let skip = false;
  function frame(now: number) {
    // Modo ahorro: tras la entrada (5 s) se dibuja un cuadro sí y otro no
    if (cfg.lowPower && t > 5) {
      skip = !skip;
      if (skip) {
        frameId = raf(frame);
        return;
      }
    }
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    t += dt;
    step(dt);
    draw();
    frameId = raf(frame);
  }

  function sync() {
    const run = wantRun && !cfg.reduced && W > 0 && built;
    if (run && !frameId) {
      last = performance.now();
      frameId = raf(frame);
    } else if (!run && frameId) {
      caf(frameId);
      frameId = 0;
    }
  }

  return {
    handle(m: EngineMsg) {
      if (m.type === 'layout') layout(m.layout);
      else if (m.type === 'pointer') {
        pointer.x = m.x;
        pointer.y = m.y;
        pointer.active = m.active;
      } else if (m.type === 'run') {
        wantRun = m.run;
        sync();
      }
    },
  };
}
