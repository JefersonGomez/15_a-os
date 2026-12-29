/** Dibujo de una mariposa en canvas: cuatro alas + cuerpo + antenas, en los colores de la fiesta. */

export interface Palette {
  inner: string;
  outer: string;
  lower: string;
  edge: string;
  spot: string;
}

export const PALETTES: Palette[] = [
  // Oro
  { inner: '#fff6d8', outer: '#d4af5a', lower: '#b8913f', edge: '#7a5a1e', spot: '#fff6d8' },
  // Champagne
  { inner: '#ffffff', outer: '#ecd594', lower: '#d4af5a', edge: '#a8823a', spot: '#ffffff' },
  // Esmeralda claro
  { inner: '#e2f7ee', outer: '#3fa483', lower: '#146b53', edge: '#0b3d2e', spot: '#ecd594' },
  // Jade con borde dorado
  { inner: '#bfeedd', outer: '#1d8a6a', lower: '#0f5240', edge: '#d4af5a', spot: '#ffffff' },
  // Marfil
  { inner: '#ffffff', outer: '#f3ead2', lower: '#e2d3a8', edge: '#c9a14b', spot: '#3fa483' },
];

const BODY = '#1e1a0f';
const TAU = Math.PI * 2;

// Los degradados se definen en coordenadas unitarias de la mariposa, así se reutilizan
// para cualquier tamaño (el canvas aplica la transformación al pintar).
const cache = new WeakMap<CanvasRenderingContext2D, Map<Palette, { up: CanvasGradient; low: CanvasGradient }>>();

function gradients(ctx: CanvasRenderingContext2D, p: Palette) {
  let map = cache.get(ctx);
  if (!map) cache.set(ctx, (map = new Map()));
  let g = map.get(p);
  if (!g) {
    const up = ctx.createRadialGradient(0.12, -0.25, 0.02, 0.3, -0.4, 1.05);
    up.addColorStop(0, p.inner);
    up.addColorStop(0.55, p.outer);
    up.addColorStop(1, p.lower);
    const low = ctx.createRadialGradient(0.08, 0.25, 0.02, 0.25, 0.35, 0.85);
    low.addColorStop(0, p.inner);
    low.addColorStop(1, p.lower);
    g = { up, low };
    map.set(p, g);
  }
  return g;
}

/**
 * @param size  largo del ala en px
 * @param angle rotación (0 = cabeza hacia arriba)
 * @param open  apertura de alas 0..1 (simula el aleteo visto desde arriba)
 */
export function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  open: number,
  p: Palette,
  alpha = 1,
) {
  const g = gradients(ctx, p);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = p.edge;
  const sx = 0.1 + 0.9 * open;

  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side * sx, 1);

    // Ala inferior
    ctx.beginPath();
    ctx.moveTo(0, 0.02);
    ctx.bezierCurveTo(0.55, 0, 0.92, 0.42, 0.64, 0.8);
    ctx.bezierCurveTo(0.44, 1.02, 0.12, 0.68, 0.02, 0.3);
    ctx.closePath();
    ctx.fillStyle = g.low;
    ctx.fill();
    ctx.stroke();

    // Ala superior
    ctx.beginPath();
    ctx.moveTo(0, -0.08);
    ctx.bezierCurveTo(0.28, -1.02, 1.18, -1.02, 0.98, -0.3);
    ctx.bezierCurveTo(0.9, 0.02, 0.36, 0.08, 0.02, 0.04);
    ctx.closePath();
    ctx.fillStyle = g.up;
    ctx.fill();
    ctx.stroke();

    // Detalles (solo si se ven)
    if (size > 8) {
      ctx.fillStyle = p.spot;
      ctx.beginPath();
      ctx.arc(0.74, -0.56, 0.085, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0.5, 0.58, 0.06, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cuerpo y cabeza
  ctx.fillStyle = BODY;
  ctx.beginPath();
  ctx.ellipse(0, 0.12, 0.06, 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -0.33, 0.08, 0, TAU);
  ctx.fill();

  // Antenas
  ctx.strokeStyle = BODY;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(0.02, -0.38);
  ctx.quadraticCurveTo(0.12, -0.64, 0.27, -0.74);
  ctx.moveTo(-0.02, -0.38);
  ctx.quadraticCurveTo(-0.12, -0.64, -0.27, -0.74);
  ctx.stroke();

  ctx.restore();
}

/* ---------- Sprites pre-dibujados ----------
 * Dibujar cada mariposa con curvas y degradados en cada cuadro es caro en celulares.
 * En su lugar se dibuja una vez cada paleta en varias aperturas de ala y luego solo
 * se copia la imagen (drawImage), que es muchísimo más rápido. */
export const SPRITE_EXT = 1.12; // medio ancho del sprite en unidades de ala
export const SPRITE_FRAMES = 12;
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
const spriteCache = new Map<string, AnyCanvas[]>();

/** Canvas fuera del DOM: funciona también dentro de un Web Worker. */
export function makeCanvas(w: number, h: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function butterflySprites(p: Palette, res: number): AnyCanvas[] {
  res = Math.max(8, Math.round(res));
  const key = `${PALETTES.indexOf(p)}:${res}`;
  let frames = spriteCache.get(key);
  if (frames) return frames;
  const px = Math.ceil(2 * SPRITE_EXT * res);
  frames = [];
  for (let f = 0; f < SPRITE_FRAMES; f++) {
    const c = makeCanvas(px, px);
    const cx = c.getContext('2d') as CanvasRenderingContext2D;
    drawButterfly(cx, px / 2, px / 2, res, 0, f / (SPRITE_FRAMES - 1), p, 1);
    frames.push(c);
  }
  spriteCache.set(key, frames);
  return frames;
}
