import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;

export const BUCKET = 'fotos';
export const configured = Boolean(url && key && !url.includes('TU-PROYECTO'));

export const supabase: SupabaseClient | null = configured
  ? createClient(url!, key!, { auth: { persistSession: false } })
  : null;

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

export function photoUrl(path: string, download?: string): string {
  if (!supabase) return '';
  return supabase.storage.from(BUCKET).getPublicUrl(path, download ? { download } : undefined).data.publicUrl;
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

/** Muestra un aviso si faltan las claves de Supabase. */
export function warnIfNotConfigured(container: HTMLElement | null) {
  if (configured || !container) return;
  container.innerHTML = `
    <div class="notice">
      <strong>Falta conectar Supabase.</strong>
      Crea el archivo <code>.env</code> con <code>PUBLIC_SUPABASE_URL</code> y
      <code>PUBLIC_SUPABASE_KEY</code> (mira el README).
    </div>`;
}
