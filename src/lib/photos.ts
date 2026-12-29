/**
 * Utilidades livianas (sin la librería de Supabase): direcciones de fotos y consultas de solo
 * lectura con fetch. Las usa la página de inicio para no descargar ~220 KB de JavaScript.
 */
const url = (import.meta.env.PUBLIC_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;

export const BUCKET = 'fotos';
export const configured = Boolean(url && key && !url.includes('TU-PROYECTO'));

export interface Photo {
  id: string;
  created_at: string;
  path: string;
  uploader: string | null;
}

export interface Note {
  id: string;
  created_at: string;
  name: string;
  message: string;
  color: 'esmeralda' | 'dorado' | 'crema';
}

/** Dirección pública de un archivo del bucket (opcionalmente como descarga con nombre). */
export function photoUrl(path: string, download?: string): string {
  if (!configured) return '';
  const base = `${url}/storage/v1/object/public/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
  return download ? `${base}?download=${encodeURIComponent(download)}` : base;
}

/** Miniatura (máx. 800 px) que se sube junto a cada foto: es la que se muestra en galerías. */
export const thumbPath = (path: string) => `mini/${path.replace(/\.[^.]+$/, '')}.jpg`;

/**
 * Pone la miniatura en un <img>; si no existe (fotos subidas antes), usa la foto completa.
 * Las fotos completas (1920 px) solo se cargan al abrirlas en grande.
 */
export function setPhotoSrc(img: HTMLImageElement, path: string) {
  img.decoding = 'async';
  img.onerror = () => {
    img.onerror = null;
    img.src = photoUrl(path);
  };
  img.src = photoUrl(thumbPath(path));
}

/** Consulta de solo lectura a la API REST de Supabase. Devuelve filas y el total si se pide. */
export async function select<T>(table: string, query: string, withCount = false): Promise<{ rows: T[]; count: number | null }> {
  if (!configured) return { rows: [], count: null };
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: key!,
      Authorization: `Bearer ${key}`,
      ...(withCount ? { Prefer: 'count=exact' } : {}),
    },
  });
  if (!res.ok) return { rows: [], count: null };
  const rows = (await res.json()) as T[];
  const range = res.headers.get('content-range'); // p. ej. "0-5/42"
  const total = range?.split('/')[1];
  return { rows, count: total && total !== '*' ? Number(total) : null };
}
