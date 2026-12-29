# XV Años · Banco de fotos y notas

Sitio para la fiesta de 15 años: los invitados escanean el QR de su mesa, suben fotos y dejan notas. Todo se actualiza en vivo.

**Hecho con:** Astro (sitio estático) + Supabase (base de datos, almacenamiento de fotos y tiempo real).

## Páginas

| Ruta        | Para qué sirve                                                       |
|-------------|-----------------------------------------------------------------------|
| `/`         | Bienvenida con el nombre, botones y las últimas fotos                |
| `/galeria`  | Subir fotos (varias a la vez), ver la galería, ampliar y descargar   |
| `/notas`    | Libro de firmas: los invitados dejan mensajes                        |
| `/qr`       | Tarjetas QR listas para imprimir y poner en las mesas                |
| `/pantalla` | Presentación en vivo de fotos y notas para la TV o el proyector      |

## 1. Configurar Supabase (una sola vez, gratis)

1. Crea una cuenta y un proyecto en <https://supabase.com>.
2. Ve a **SQL Editor → New query**, pega todo el contenido de [`supabase/setup.sql`](supabase/setup.sql) y pulsa **Run**.
   Eso crea las tablas, los permisos, el bucket `fotos` y activa el tiempo real.
3. Ve a **Project Settings → API** (o **API Keys**) y copia:
   - la **Project URL**
   - la **publishable key** (o la `anon` key)
4. Copia `.env.example` como `.env` y pega esos dos valores.

> Nunca uses la `service_role` / secret key en este sitio: es privada.

## 2. Personalizar

Edita [`src/config.ts`](src/config.ts): nombre, fecha, frase, hashtag y la URL final del sitio.
Los colores están en `src/styles/global.css` (variables al inicio).

## 3. Probar en tu computadora

```bash
npm install
npm run dev
```

Abre <http://localhost:4321>. Como usa `--host`, también puedes abrirlo desde tu celular en la misma red Wi-Fi con la IP que muestra la terminal.

## 4. Publicarlo (gratis)

**Vercel** (recomendado): sube el proyecto a GitHub, impórtalo en <https://vercel.com>, y en *Environment Variables* agrega `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_KEY`. Vercel detecta Astro solo.
(Netlify o Cloudflare Pages funcionan igual: comando `npm run build`, carpeta `dist`).

Luego pon la URL final en `siteUrl` de `src/config.ts`, entra a `/qr` e imprime las tarjetas.

## Moderación durante la fiesta

Los invitados pueden **agregar** fotos y notas pero no editar ni borrar nada.
Si algo no debe verse: en Supabase → **Table Editor** → `photos` o `notes` → cambia `hidden` a `true`. Desaparece de inmediato para los nuevos visitantes (la pantalla se recarga sola cada hora, o recárgala a mano).

## Después de la fiesta: descargar todas las fotos

En Supabase → **Storage → fotos** puedes descargarlas, o con la CLI:
`npx supabase storage cp -r ss:///fotos ./fotos --experimental`

## Notas técnicas

- Las fotos se reducen en el celular antes de subirse (máx. 1920 px, JPEG): suben rápido con datos móviles y la galería carga ligera.
- El plan gratuito de Supabase da 1 GB de almacenamiento ≈ 2.000–3.000 fotos así comprimidas.
