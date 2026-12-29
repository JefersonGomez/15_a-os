-- =====================================================================
--  XV Años · configuración de Supabase
--  Pega todo este archivo en Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Tablas ----------
create table if not exists public.photos (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  path        text not null check (char_length(path) between 1 and 200),
  uploader    text check (char_length(uploader) <= 60),
  hidden      boolean not null default false   -- pon true para ocultar una foto
);

create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 60),
  message     text not null check (char_length(message) between 1 and 500),
  color       text not null default 'esmeralda'
              check (color in ('esmeralda', 'dorado', 'crema')),
  hidden      boolean not null default false   -- pon true para ocultar una nota
);

create index if not exists photos_created_idx on public.photos (created_at desc);
create index if not exists notes_created_idx  on public.notes  (created_at desc);

-- ---------- Permisos ----------
-- Los proyectos nuevos de Supabase no dan permisos automáticos al rol anon.
-- Solo leer y agregar: nada de editar ni borrar.
grant usage on schema public to anon, authenticated;
grant select, insert on public.photos to anon, authenticated;
grant select, insert on public.notes  to anon, authenticated;

-- ---------- Seguridad (RLS) ----------
-- Los invitados (rol anon) pueden ver lo visible y agregar cosas nuevas,
-- pero NO pueden editar ni borrar. Tú moderas desde el panel de Supabase.
alter table public.photos enable row level security;
alter table public.notes  enable row level security;

drop policy if exists "ver fotos visibles"  on public.photos;
drop policy if exists "subir fotos"         on public.photos;
drop policy if exists "ver notas visibles"  on public.notes;
drop policy if exists "escribir notas"      on public.notes;

create policy "ver fotos visibles" on public.photos
  for select to anon, authenticated using (hidden = false);
create policy "subir fotos" on public.photos
  for insert to anon, authenticated with check (hidden = false);

create policy "ver notas visibles" on public.notes
  for select to anon, authenticated using (hidden = false);
create policy "escribir notas" on public.notes
  for insert to anon, authenticated with check (hidden = false);

-- ---------- Tiempo real ----------
-- Para que las fotos y notas nuevas aparezcan solas en todos los celulares.
do $$
begin
  begin alter publication supabase_realtime add table public.photos; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.notes;  exception when duplicate_object then null; end;
end $$;

-- ---------- Almacenamiento de fotos ----------
-- Bucket público (cualquiera con el link puede ver la foto), máximo 15 MB por archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 15728640,
        array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "invitados suben fotos" on storage.objects;
create policy "invitados suben fotos" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'fotos');
