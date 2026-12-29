/**
 * Reduce la foto antes de subirla (máx. 1920 px, JPEG 85 %).
 * Una foto de celular de 5–10 MB queda en ~400 KB: sube rápido con datos móviles
 * y la galería carga ligera. Si el navegador no puede procesarla, se sube la original.
 */
export async function compressImage(file: Blob, maxSide = 1920, quality = 0.85): Promise<Blob> {
  if (file.type === 'image/gif') return file; // conservar animación
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size < file.size) return blob;
    return file;
  } catch {
    return file;
  }
}

export function extensionFor(blob: Blob, fallbackName = ''): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };
  return map[blob.type] ?? (fallbackName.split('.').pop()?.toLowerCase() || 'jpg');
}
