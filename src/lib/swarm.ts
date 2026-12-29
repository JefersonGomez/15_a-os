import { createEngine, type EngineConfig, type EngineMsg, type Point } from './engine';

export type { Point };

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

/**
 * Crea un enjambre animado en un canvas. Si el navegador lo permite, la animación corre
 * en un Web Worker (OffscreenCanvas): así no compite con el scroll ni con el resto de la página.
 */
export function createSwarm(opts: SwarmOptions) {
  const { canvas } = opts;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cfg: EngineConfig = {
    free: opts.free ?? 0,
    stars: !!opts.stars,
    alpha: opts.alpha ?? 1,
    maxDelay: opts.maxDelay ?? 2.6,
    reduced,
    lowPower: window.innerWidth < 900 || matchMedia('(hover: none)').matches,
  };

  let send: (m: EngineMsg) => void;
  let worker: Worker | null = null;
  if ('transferControlToOffscreen' in canvas && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./swarm.worker.ts', import.meta.url), { type: 'module' });
      const off = canvas.transferControlToOffscreen();
      worker.postMessage({ type: 'init', canvas: off, cfg }, [off]);
    } catch {
      worker?.terminate();
      worker = null;
    }
  }
  if (worker) {
    const w = worker;
    send = (m) => w.postMessage(m);
  } else {
    const engine = createEngine(canvas, cfg);
    send = (m) => engine.handle(m);
  }

  let visible = false;
  let built = false;
  const updateRunning = () => send({ type: 'run', run: visible && !document.hidden && built });

  async function layout() {
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (!W || !H) return;
    // En celular basta con 1.25x: el canvas ocupa toda la pantalla y cada pixel cuesta
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 600 ? 1.25 : 2);
    const points = opts.targets ? await opts.targets(W, H) : [];
    const size = opts.size?.(W, H) ?? 8;
    const freeSize = opts.freeSize?.(W, H) ?? size * 1.6;
    send({ type: 'layout', layout: { W, H, dpr, points, size, freeSize } });
    built = true;
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    updateRunning();
  });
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
    resizeTimer = window.setTimeout(
      async () => {
        await layout();
        updateRunning();
      },
      built ? 200 : 0,
    );
  });
  ro.observe(canvas);

  const pt = opts.pointerTarget;
  if (pt && !reduced) {
    // La posición del canvas se mide solo al tocar o cada cierto tiempo (no en cada scroll)
    let rect = canvas.getBoundingClientRect();
    let measured = 0;
    const move = (e: PointerEvent) => {
      if (e.type === 'pointerdown' || e.timeStamp - measured > 150) {
        rect = canvas.getBoundingClientRect();
        measured = e.timeStamp;
      }
      send({ type: 'pointer', x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
    };
    const leave = () => send({ type: 'pointer', x: -9999, y: -9999, active: false });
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
  // Distancia mínima entre mariposas: se va reduciendo hasta lograr la cantidad.
  // Con una cuadrícula, cada punto solo se compara con sus vecinos (rápido incluso en celular).
  let minD = Math.sqrt((candidates.length * stepPx * stepPx) / count) * 1.1;
  let chosen: Point[] = [];
  for (let iter = 0; iter < 8; iter++) {
    chosen = [];
    const md2 = minD * minD;
    const cell = minD;
    const cols = Math.ceil(w / cell) + 1;
    const grid = new Map<number, Point[]>();
    for (const p of candidates) {
      if (chosen.length >= count) break;
      const cx = Math.floor(p.x / cell);
      const cy = Math.floor(p.y / cell);
      let ok = true;
      for (let gy = cy - 1; gy <= cy + 1 && ok; gy++) {
        for (let gx = cx - 1; gx <= cx + 1 && ok; gx++) {
          const bucket = grid.get(gy * cols + gx);
          if (!bucket) continue;
          for (const q of bucket) {
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            if (dx * dx + dy * dy < md2) {
              ok = false;
              break;
            }
          }
        }
      }
      if (ok) {
        chosen.push(p);
        const key = cy * cols + cx;
        const b = grid.get(key);
        if (b) b.push(p);
        else grid.set(key, [p]);
      }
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
