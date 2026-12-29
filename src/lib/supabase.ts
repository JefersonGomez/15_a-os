import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { configured } from './photos';

// Lo liviano (tipos, direcciones de fotos, miniaturas) vive en photos.ts para que la página de
// inicio no tenga que descargar esta librería.
export { BUCKET, configured, photoUrl, thumbPath, setPhotoSrc, type Photo, type Note } from './photos';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;

export const supabase: SupabaseClient | null = configured
  ? createClient(url!, key!, { auth: { persistSession: false } })
  : null;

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
