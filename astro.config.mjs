// @ts-check
import { defineConfig } from 'astro/config';

// Sitio 100% estático: se puede publicar gratis en Vercel, Netlify o Cloudflare Pages.
export default defineConfig({
  output: 'static',
});
